import { sectRepository, Sect, SectMember, CreateSectData } from '../models/sect.repository';
import { userRepository } from '../models/user.repository';
import { messageRepository } from '../models/message.repository';
import { SECT_CONFIG, SectLevel, REALM_NAMES } from '../types';
import { ValidationError, NotFoundError, ConflictError, ForbiddenError } from '../utils/errors';
import db, { withTransactionSync } from '../models/database';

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
  createSect(data: CreateSectData): CreateSectResult {
    const existingSect = sectRepository.getUserSect(data.leader_id);
    if (existingSect) {
      throw new ConflictError('您已加入宗门，无法创建新宗门');
    }

    const cultivation = userRepository.getCultivation(data.leader_id);
    if (!cultivation) {
      throw new NotFoundError('用户修仙数据不存在');
    }

    const requiredQi = SECT_CONFIG[SectLevel.LEVEL_1].requiredQi;
    if (cultivation.total_qi < requiredQi) {
      throw new ValidationError(`创建宗门需要 ${requiredQi} 真气，当前真气不足`);
    }

    let sect: any;
    withTransactionSync(() => {
      // 名称唯一性检查放在事务内，防止 TOCTOU 竞争
      const existing = sectRepository.findByName(data.name);
      if (existing) {
        throw new ConflictError('宗门名称已存在');
      }

      sect = sectRepository.create(data);
      // 只从 total_qi 扣除，current_qi 按比例减少（避免 current_qi 被"打折"扣除）
      const qiDeducted = Math.min(requiredQi, cultivation.total_qi);
      userRepository.updateCultivation(data.leader_id, {
        total_qi: Math.max(0, cultivation.total_qi - qiDeducted),
        current_qi: Math.max(0, cultivation.current_qi - qiDeducted),
      });
    });

    return {
      sect: this.getSectInfo(sect),
      message: `宗门「${sect.name}」创建成功！`,
    };
  }

  // 获取宗门详情
  getSect(sectId: string): SectInfo {
    const sect = sectRepository.findById(sectId);
    if (!sect) {
      throw new NotFoundError('宗门不存在');
    }
    return this.getSectInfo(sect);
  }

  // 获取宗门列表
  getSectList(limit: number = 20, offset: number = 0): { sects: SectInfo[]; total: number } {
    const sects = sectRepository.findAll(limit, offset);
    const total = sectRepository.count();

    return {
      sects: sects.map(s => this.getSectInfo(s)),
      total,
    };
  }

  // 搜索宗门
  searchSects(keyword: string): SectInfo[] {
    const sects = sectRepository.search(keyword);
    return sects.map(s => this.getSectInfo(s));
  }

  // 加入宗门
  joinSect(sectId: string, userId: string): JoinSectResult {
    const sect = sectRepository.findById(sectId);
    if (!sect) {
      throw new NotFoundError('宗门不存在');
    }

    const existingSect = sectRepository.getUserSect(userId);
    if (existingSect) {
      throw new ConflictError('您已加入宗门，请先退出当前宗门');
    }

    const member = sectRepository.joinSect(sectId, userId);

    return {
      member,
      sect,
      message: `成功加入宗门「${sect.name}」！`,
    };
  }

  // 退出宗门
  leaveSect(userId: string): { success: boolean; message: string } {
    const userSect = sectRepository.getUserSect(userId);
    if (!userSect) {
      throw new ConflictError('您没有加入任何宗门');
    }

    withTransactionSync(() => {
      sectRepository.leaveSectInternal(userSect.sect.id, userId);
      // 同步清理宗门聊天室成员
      messageRepository.removeSectRoomMember(userSect.sect.id, userId);
    });

    return {
      success: true,
      message: `已退出宗门「${userSect.sect.name}」`,
    };
  }

  // 获取用户宗门信息
  getUserSect(userId: string): { sect: SectInfo; member: MemberInfo } | null {
    const userSect = sectRepository.getUserSect(userId);
    if (!userSect) return null;

    const members = sectRepository.getMembers(userSect.sect.id);
    const memberInfo = members.find(m => m.user_id === userId);
    if (!memberInfo) return null;

    // REALM_NAMES imported at top
    return {
      sect: this.getSectInfo(userSect.sect),
      member: {
        ...memberInfo,
        realm_name: REALM_NAMES[memberInfo.realm_level] || '未知',
      },
    };
  }

  // 获取宗门成员列表
  getSectMembers(sectId: string): MemberInfo[] {
    const sect = sectRepository.findById(sectId);
    if (!sect) {
      throw new NotFoundError('宗门不存在');
    }

    const members = sectRepository.getMembers(sectId);
    // REALM_NAMES imported at top

    return members.map(m => ({
      ...m,
      realm_name: REALM_NAMES[m.realm_level] || '未知',
    }));
  }

  // 设置长老
  setElder(sectId: string, userId: string, operatorId: string): { success: boolean; message: string } {
    return withTransactionSync(() => {
      const sect = sectRepository.findById(sectId);
      if (!sect) throw new NotFoundError('宗门不存在');
      if (sect.leader_id !== operatorId) throw new ForbiddenError('只有掌门可以设置长老');

      const success = sectRepository.updateMemberRole(sectId, userId, 'elder');
      if (!success) throw new ConflictError('设置长老失败');

      return { success: true, message: '已将该成员设为长老' };
    });
  }

  // 移除长老
  removeElder(sectId: string, userId: string, operatorId: string): { success: boolean; message: string } {
    return withTransactionSync(() => {
      const sect = sectRepository.findById(sectId);
      if (!sect) throw new NotFoundError('宗门不存在');
      if (sect.leader_id !== operatorId) throw new ForbiddenError('只有掌门可以移除长老');

      const success = sectRepository.updateMemberRole(sectId, userId, 'member');
      if (!success) throw new ConflictError('移除长老失败');

      return { success: true, message: '已移除该成员长老职位' };
    });
  }

  // 转让掌门
  transferLeadership(sectId: string, toUserId: string, fromUserId: string): { success: boolean; message: string } {
    return withTransactionSync(() => {
      const sect = sectRepository.findById(sectId);
      if (!sect) throw new NotFoundError('宗门不存在');
      if (sect.leader_id !== fromUserId) throw new ForbiddenError('只有掌门可以转让宗门');

      // 验证目标用户是宗门成员（事务内，防止 TOCTOU 竞态）
      const members = sectRepository.getMembers(sectId);
      const targetMember = members.find(m => m.user_id === toUserId);
      if (!targetMember) throw new NotFoundError('目标用户不是宗门成员');

      sectRepository.transferLeadershipInternal(sectId, fromUserId, toUserId);
      return { success: true, message: '掌门之位已成功转让' };
    });
  }

  // 解散宗门
  dismissSect(sectId: string, userId: string): { success: boolean; message: string } {
    return withTransactionSync(() => {
      const sect = sectRepository.findById(sectId);
      if (!sect) throw new NotFoundError('宗门不存在');
      if (sect.leader_id !== userId) throw new ForbiddenError('只有掌门可以解散宗门');

      const members = sectRepository.getMembers(sectId);
      for (const member of members) {
        messageRepository.removeSectRoomMember(sectId, member.user_id);
      }
      db.prepare('DELETE FROM sect_members WHERE sect_id = ?').run(sectId);
      sectRepository.delete(sectId);

      return { success: true, message: `宗门「${sect.name}」已解散` };
    });
  }

  // 升级宗门
  upgradeSect(sectId: string, userId: string): { success: boolean; message: string; newLevel: number } {
    return withTransactionSync(() => {
      const sect = sectRepository.findById(sectId);
      if (!sect) throw new NotFoundError('宗门不存在');
      if (sect.leader_id !== userId) throw new ForbiddenError('只有掌门可以升级宗门');

      const nextLevel = sect.level + 1;
      const nextConfig = SECT_CONFIG[nextLevel];
      if (!nextConfig) {
        throw new ValidationError('宗门已达最高等级');
      }

      sectRepository.updateTotalQi(sectId);
      const updatedSect = sectRepository.findById(sectId)!;

      if (updatedSect.total_qi < nextConfig.requiredQi) {
        throw new ValidationError(`宗门总真气不足，需要 ${nextConfig.requiredQi}，当前 ${updatedSect.total_qi}`);
      }

      sectRepository.update(sectId, {
        level: nextLevel,
        max_members: nextConfig.maxMembers,
      });

      return {
        success: true,
        message: `宗门升级成功！当前等级 ${nextLevel}，成员上限 ${nextConfig.maxMembers}，真气加成 ${(nextConfig.bonus * 100).toFixed(0)}%`,
        newLevel: nextLevel,
      };
    });
  }

  // 更新宗门真气
  updateSectQi(sectId: string): void {
    sectRepository.updateTotalQi(sectId);
  }

  // 获取宗门排行榜
  getLeaderboard(limit: number = 100): any[] {
    const sects = sectRepository.getLeaderboard(limit);
    return sects.map(s => {
      const info = this.getSectInfo(s);
      return {
        rank: s.rank,
        sect_id: info.id,
        sect_name: info.name,
        level: info.level,
        total_true_qi: info.total_qi,
        member_count: info.member_count,
      };
    });
  }

  // 获取宗门等级配置
  getSectLevelConfig(): Record<number, { maxMembers: number; requiredQi: number; bonus: number }> {
    return SECT_CONFIG;
  }

  // 私有方法：获取宗门详细信息
  private getSectInfo(sect: Sect): SectInfo {
    let leaderName: string | undefined;
    if (sect.leader_id) {
      const leader = userRepository.findById(sect.leader_id);
      leaderName = leader?.nickname || leader?.username;
    }
    // 将 total_qi 映射为 total_true_qi 以匹配前端期望
    const { total_qi, ...rest } = sect as any;
    return { ...rest, total_true_qi: total_qi, leader_name: leaderName };
  }
}

export const sectService = new SectService();
