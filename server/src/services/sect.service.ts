import { sectRepository, Sect, SectMember, CreateSectData } from '../models/sect.repository';
import { userRepository } from '../models/user.repository';
import { SECT_CONFIG, SectLevel } from '../types';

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
      throw new Error('您已加入宗门，无法创建新宗门');
    }

    const existing = sectRepository.findByName(data.name);
    if (existing) {
      throw new Error('宗门名称已存在');
    }

    const cultivation = userRepository.getCultivation(data.leader_id);
    if (!cultivation) {
      throw new Error('用户修仙数据不存在');
    }

    const requiredQi = SECT_CONFIG[SectLevel.LEVEL_1].requiredQi;
    if (cultivation.total_qi < requiredQi) {
      throw new Error(`创建宗门需要 ${requiredQi} 真气，当前真气不足`);
    }

    const sect = sectRepository.create(data);

    userRepository.updateCultivation(data.leader_id, {
      total_qi: cultivation.total_qi - requiredQi,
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
      throw new Error('宗门不存在');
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
    // 检查是否已有宗门
    const existingSect = sectRepository.getUserSect(userId);
    if (existingSect) {
      throw new Error('您已加入宗门，请先退出当前宗门');
    }

    const member = sectRepository.joinSect(sectId, userId);
    const sect = sectRepository.findById(sectId)!;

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
      throw new Error('您没有加入任何宗门');
    }

    sectRepository.leaveSect(userSect.sect.id, userId);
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

    const { REALM_NAMES } = require('../types');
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
      throw new Error('宗门不存在');
    }

    const members = sectRepository.getMembers(sectId);
    const { REALM_NAMES } = require('../types');

    return members.map(m => ({
      ...m,
      realm_name: REALM_NAMES[m.realm_level] || '未知',
    }));
  }

  // 设置长老
  setElder(sectId: string, userId: string, operatorId: string): { success: boolean; message: string } {
    const sect = sectRepository.findById(sectId);
    if (!sect) throw new Error('宗门不存在');
    if (sect.leader_id !== operatorId) throw new Error('只有掌门可以设置长老');

    const success = sectRepository.updateMemberRole(sectId, userId, 'elder');
    if (!success) throw new Error('设置长老失败');

    return { success: true, message: '已将该成员设为长老' };
  }

  // 移除长老
  removeElder(sectId: string, userId: string, operatorId: string): { success: boolean; message: string } {
    const sect = sectRepository.findById(sectId);
    if (!sect) throw new Error('宗门不存在');
    if (sect.leader_id !== operatorId) throw new Error('只有掌门可以移除长老');

    const success = sectRepository.updateMemberRole(sectId, userId, 'member');
    if (!success) throw new Error('移除长老失败');

    return { success: true, message: '已移除该成员长老职位' };
  }

  // 转让掌门
  transferLeadership(sectId: string, toUserId: string, fromUserId: string): { success: boolean; message: string } {
    const sect = sectRepository.findById(sectId);
    if (!sect) throw new Error('宗门不存在');
    if (sect.leader_id !== fromUserId) throw new Error('只有掌门可以转让宗门');

    // 验证目标用户是宗门成员
    const members = sectRepository.getMembers(sectId);
    const targetMember = members.find(m => m.user_id === toUserId);
    if (!targetMember) throw new Error('目标用户不是宗门成员');

    sectRepository.transferLeadership(sectId, fromUserId, toUserId);
    return { success: true, message: '掌门之位已成功转让' };
  }

  // 解散宗门
  dismissSect(sectId: string, userId: string): { success: boolean; message: string } {
    const sect = sectRepository.findById(sectId);
    if (!sect) throw new Error('宗门不存在');
    if (sect.leader_id !== userId) throw new Error('只有掌门可以解散宗门');

    // 删除所有成员
    const members = sectRepository.getMembers(sectId);
    for (const member of members) {
      if (member.role !== 'leader') {
        sectRepository.leaveSect(sectId, member.user_id);
      }
    }

    // 删除宗门
    sectRepository.delete(sectId);
    return { success: true, message: `宗门「${sect.name}」已解散` };
  }

  // 更新宗门真气
  updateSectQi(sectId: string): void {
    sectRepository.updateTotalQi(sectId);
  }

  // 获取宗门排行榜
  getLeaderboard(limit: number = 100): (SectInfo & { rank: number })[] {
    const sects = sectRepository.getLeaderboard(limit);
    return sects.map(s => ({ ...this.getSectInfo(s), rank: s.rank }));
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
    return { ...sect, leader_name: leaderName };
  }
}

export const sectService = new SectService();
