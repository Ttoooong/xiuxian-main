import { sectRepository, Sect, SectMember, CreateSectData } from '../models/sect.repository';
import { userRepository } from '../models/user.repository';
import { messageRepository } from '../models/message.repository';
import { SECT_CONFIG, SectLevel, REALM_NAMES } from '../types';
import { withTransaction } from '../models/database';
import { ValidationError, NotFoundError, ConflictError, ForbiddenError } from '../utils/errors';

export interface SectInfo extends Sect {
  leader_name?: string;
}

export interface MemberInfo extends SectMember {
  username: string;
  nickname: string;
  realm_level: number;
  realm_name: string;
}

export interface CreateSectResult {
  sect: SectInfo;
  message: string;
}

export interface JoinSectResult {
  member: SectMember;
  sect: Sect;
  message: string;
}

export class SectService {
  // 创建宗门
  async createSect(data: CreateSectData): Promise<CreateSectResult> {
    const existingSect = await sectRepository.getUserSect(data.leader_id);
    if (existingSect) {
      throw new ConflictError('您已加入宗门，无法创建新宗门');
    }

    const cultivation = await userRepository.getCultivation(data.leader_id);
    if (!cultivation) {
      throw new NotFoundError('用户修仙数据不存在');
    }

    const requiredQi = SECT_CONFIG[SectLevel.LEVEL_1].requiredQi;
    if (cultivation.total_qi < requiredQi) {
      throw new ValidationError(`创建宗门需要 ${requiredQi} 真气，当前真气不足`);
    }

    let sect: Sect | null = null;
    await withTransaction(async (tx) => {
      // 名称唯一性检查放在事务内，防止 TOCTOU 竞争
      const existing = (await tx.get(
        'SELECT * FROM sects WHERE name = ?',
        [data.name]
      )) as Sect | null;
      if (existing) {
        throw new ConflictError('宗门名称已存在');
      }

      // 内部直接执行事务性创建
      const { v4: uuidv4 } = await import('uuid');
      const id = uuidv4();
      const now = new Date().toISOString();
      await tx.run(
        `INSERT INTO sects (id, name, description, leader_id, level, total_qi, member_count, max_members, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, 0, 1, 50, ?, ?)`,
        [id, data.name, data.description || null, data.leader_id, now, now]
      );
      await tx.run(
        `INSERT INTO sect_members (id, sect_id, user_id, role, joined_at)
         VALUES (?, ?, ?, 'leader', ?)`,
        [uuidv4(), id, data.leader_id, now]
      );

      const qiDeducted = Math.min(requiredQi, cultivation.total_qi);
      await tx.run(
        `UPDATE user_cultivation
         SET total_qi = ?, current_qi = ?
         WHERE user_id = ?`,
        [
          Math.max(0, cultivation.total_qi - qiDeducted),
          Math.max(0, cultivation.current_qi - qiDeducted),
          data.leader_id,
        ]
      );

      sect = (await tx.get('SELECT * FROM sects WHERE id = ?', [id])) as Sect;
    });

    return {
      sect: await this.getSectInfo(sect!),
      message: `宗门「${sect!.name}」创建成功！`,
    };
  }

  // 获取宗门详情
  async getSect(sectId: string): Promise<SectInfo> {
    const sect = await sectRepository.findById(sectId);
    if (!sect) {
      throw new NotFoundError('宗门不存在');
    }
    return await this.getSectInfo(sect);
  }

  // 获取宗门列表
  async getSectList(limit: number = 20, offset: number = 0): Promise<{ sects: SectInfo[]; total: number }> {
    const sects = await sectRepository.findAll(limit, offset);
    const total = await sectRepository.count();

    const sectsWithInfo = await Promise.all(
      sects.map(s => this.getSectInfo(s))
    );

    return {
      sects: sectsWithInfo,
      total,
    };
  }

  // 搜索宗门
  async searchSects(keyword: string): Promise<SectInfo[]> {
    const sects = await sectRepository.search(keyword);
    return await Promise.all(sects.map(s => this.getSectInfo(s)));
  }

  // 加入宗门
  async joinSect(sectId: string, userId: string): Promise<JoinSectResult> {
    const sect = await sectRepository.findById(sectId);
    if (!sect) {
      throw new NotFoundError('宗门不存在');
    }

    const existingSect = await sectRepository.getUserSect(userId);
    if (existingSect) {
      throw new ConflictError('您已加入宗门，请先退出当前宗门');
    }

    const member = await sectRepository.joinSect(sectId, userId);

    return {
      member,
      sect,
      message: `成功加入宗门「${sect.name}」！`,
    };
  }

  // 退出宗门
  async leaveSect(userId: string): Promise<{ success: boolean; message: string }> {
    const userSect = await sectRepository.getUserSect(userId);
    if (!userSect) {
      throw new ConflictError('您没有加入任何宗门');
    }

    await withTransaction(async (tx) => {
      const member = (await tx.get(
        'SELECT * FROM sect_members WHERE sect_id = ? AND user_id = ?',
        [userSect.sect.id, userId]
      )) as SectMember | undefined;
      if (!member) throw new Error('您不是该宗门成员');
      if (member.role === 'leader') throw new Error('掌门不能退出宗门，请先转让掌门之位');

      const result = await tx.run(
        'DELETE FROM sect_members WHERE sect_id = ? AND user_id = ?',
        [userSect.sect.id, userId]
      );

      if (result.changes > 0) {
        await tx.run(
          'UPDATE sects SET member_count = GREATEST(0, member_count - 1) WHERE id = ?',
          [userSect.sect.id]
        );
      }

      await messageRepository.removeSectRoomMember(userSect.sect.id, userId);
    });

    return {
      success: true,
      message: `已退出宗门「${userSect.sect.name}」`,
    };
  }

  // 获取用户宗门信息
  async getUserSect(userId: string): Promise<{ sect: SectInfo; member: MemberInfo } | null> {
    const userSect = await sectRepository.getUserSect(userId);
    if (!userSect) return null;

    const members = await sectRepository.getMembers(userSect.sect.id);
    const memberInfo = members.find(m => m.user_id === userId);
    if (!memberInfo) return null;

    return {
      sect: await this.getSectInfo(userSect.sect),
      member: {
        ...memberInfo,
        realm_name: REALM_NAMES[memberInfo.realm_level] || '未知',
      },
    };
  }

  // 获取宗门成员列表
  async getSectMembers(sectId: string): Promise<MemberInfo[]> {
    const sect = await sectRepository.findById(sectId);
    if (!sect) {
      throw new NotFoundError('宗门不存在');
    }

    const members = await sectRepository.getMembers(sectId);

    return members.map(m => ({
      ...m,
      realm_name: REALM_NAMES[m.realm_level] || '未知',
    }));
  }

  // 设置长老
  async setElder(sectId: string, userId: string, operatorId: string): Promise<{ success: boolean; message: string }> {
    return await withTransaction(async (tx) => {
      const sect = (await tx.get('SELECT * FROM sects WHERE id = ?', [sectId])) as Sect | null;
      if (!sect) throw new NotFoundError('宗门不存在');
      if (sect.leader_id !== operatorId) throw new ForbiddenError('只有掌门可以设置长老');

      const result = await tx.run(
        `UPDATE sect_members SET role = ? WHERE sect_id = ? AND user_id = ? AND role != 'leader'`,
        ['elder', sectId, userId]
      );
      if (result.changes === 0) throw new ConflictError('设置长老失败');

      return { success: true, message: '已将该成员设为长老' };
    });
  }

  // 移除长老
  async removeElder(sectId: string, userId: string, operatorId: string): Promise<{ success: boolean; message: string }> {
    return await withTransaction(async (tx) => {
      const sect = (await tx.get('SELECT * FROM sects WHERE id = ?', [sectId])) as Sect | null;
      if (!sect) throw new NotFoundError('宗门不存在');
      if (sect.leader_id !== operatorId) throw new ForbiddenError('只有掌门可以移除长老');

      const result = await tx.run(
        `UPDATE sect_members SET role = ? WHERE sect_id = ? AND user_id = ? AND role != 'leader'`,
        ['member', sectId, userId]
      );
      if (result.changes === 0) throw new ConflictError('移除长老失败');

      return { success: true, message: '已移除该成员长老职位' };
    });
  }

  // 转让掌门
  async transferLeadership(sectId: string, toUserId: string, fromUserId: string): Promise<{ success: boolean; message: string }> {
    return await withTransaction(async (tx) => {
      const sect = (await tx.get('SELECT * FROM sects WHERE id = ?', [sectId])) as Sect | null;
      if (!sect) throw new NotFoundError('宗门不存在');
      if (sect.leader_id !== fromUserId) throw new ForbiddenError('只有掌门可以转让宗门');

      const targetMember = (await tx.get(
        'SELECT * FROM sect_members WHERE sect_id = ? AND user_id = ?',
        [sectId, toUserId]
      )) as SectMember | undefined;
      if (!targetMember) throw new NotFoundError('目标用户不是宗门成员');

      if (fromUserId !== toUserId) {
        await tx.run(`UPDATE sect_members SET role = 'member' WHERE sect_id = ? AND user_id = ?`, [sectId, fromUserId]);
        await tx.run(`UPDATE sect_members SET role = 'leader' WHERE sect_id = ? AND user_id = ?`, [sectId, toUserId]);
        await tx.run(`UPDATE sects SET leader_id = ? WHERE id = ?`, [toUserId, sectId]);
      }
      return { success: true, message: '掌门之位已成功转让' };
    });
  }

  // 解散宗门
  async dismissSect(sectId: string, userId: string): Promise<{ success: boolean; message: string }> {
    return await withTransaction(async (tx) => {
      const sect = (await tx.get('SELECT * FROM sects WHERE id = ?', [sectId])) as Sect | null;
      if (!sect) throw new NotFoundError('宗门不存在');
      if (sect.leader_id !== userId) throw new ForbiddenError('只有掌门可以解散宗门');

      const members = (await tx.all(
        'SELECT user_id FROM sect_members WHERE sect_id = ?',
        [sectId]
      )) as { user_id: string }[];
      for (const member of members) {
        await messageRepository.removeSectRoomMember(sectId, member.user_id);
      }
      await tx.run('DELETE FROM sect_members WHERE sect_id = ?', [sectId]);
      await tx.run('DELETE FROM sects WHERE id = ?', [sectId]);

      return { success: true, message: `宗门「${sect.name}」已解散` };
    });
  }

  // 升级宗门
  async upgradeSect(sectId: string, userId: string): Promise<{ success: boolean; message: string; newLevel: number }> {
    return await withTransaction(async (tx) => {
      const sect = (await tx.get('SELECT * FROM sects WHERE id = ?', [sectId])) as Sect | null;
      if (!sect) throw new NotFoundError('宗门不存在');
      if (sect.leader_id !== userId) throw new ForbiddenError('只有掌门可以升级宗门');

      const nextLevel = sect.level + 1;
      const nextConfig = SECT_CONFIG[nextLevel];
      if (!nextConfig) {
        throw new ValidationError('宗门已达最高等级');
      }

      // 重新计算总真气
      await tx.run(
        `UPDATE sects SET total_qi = (
           SELECT COALESCE(SUM(uc.total_qi), 0)
           FROM sect_members sm
           JOIN user_cultivation uc ON sm.user_id = uc.user_id
           WHERE sm.sect_id = ?
         )
         WHERE id = ?`,
        [sectId, sectId]
      );
      const updatedSect = (await tx.get('SELECT * FROM sects WHERE id = ?', [sectId])) as Sect;

      if (updatedSect.total_qi < nextConfig.requiredQi) {
        throw new ValidationError(`宗门总真气不足，需要 ${nextConfig.requiredQi}，当前 ${updatedSect.total_qi}`);
      }

      await tx.run(
        `UPDATE sects SET level = ?, max_members = ?, updated_at = ? WHERE id = ?`,
        [nextLevel, nextConfig.maxMembers, new Date().toISOString(), sectId]
      );

      return {
        success: true,
        message: `宗门升级成功！当前等级 ${nextLevel}，成员上限 ${nextConfig.maxMembers}，真气加成 ${(nextConfig.bonus * 100).toFixed(0)}%`,
        newLevel: nextLevel,
      };
    });
  }

  // 更新宗门真气
  async updateSectQi(sectId: string): Promise<void> {
    await sectRepository.updateTotalQi(sectId);
  }

  // 获取宗门排行榜
  async getLeaderboard(limit: number = 100): Promise<any[]> {
    const sects = await sectRepository.getLeaderboard(limit);
    const results: any[] = [];
    for (const s of sects) {
      const info = await this.getSectInfo(s);
      results.push({
        rank: s.rank,
        sect_id: info.id,
        sect_name: info.name,
        level: info.level,
        total_true_qi: info.total_qi,
        member_count: info.member_count,
      });
    }
    return results;
  }

  // 获取宗门等级配置
  getSectLevelConfig(): Record<number, { maxMembers: number; requiredQi: number; bonus: number }> {
    return SECT_CONFIG;
  }

  // 私有方法：获取宗门详细信息
  private async getSectInfo(sect: Sect): Promise<SectInfo> {
    let leaderName: string | undefined;
    if (sect.leader_id) {
      const leader = await userRepository.findById(sect.leader_id);
      leaderName = leader?.nickname || leader?.username;
    }
    // 将 total_qi 映射为 total_true_qi 以匹配前端期望
    const { total_qi, ...rest } = sect as any;
    return { ...rest, total_true_qi: total_qi, leader_name: leaderName };
  }
}

export const sectService = new SectService();