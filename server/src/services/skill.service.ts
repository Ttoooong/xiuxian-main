import { skillRepository, Skill, UserSkill } from '../models/skill.repository';
import { userRepository } from '../models/user.repository';
import { vipRepository } from '../models/vip.repository';
import { REALM_NAMES } from '../types';
import { NotFoundError, ConflictError, ForbiddenError, ValidationError } from '../utils/errors';

export interface SkillInfo extends Skill {
  level?: number;
  owned?: boolean;
}

export interface LearnSkillResult {
  skill: SkillInfo;
  message: string;
}

export class SkillService {
  // 获取功法商店列表
  getSkillShop(userId: string): SkillInfo[] {
    const allSkills = skillRepository.findAll();
    const userSkills = skillRepository.getUserSkills(userId);

    const userSkillMap = new Map<string, number>();
    for (const us of userSkills) {
      userSkillMap.set(us.skill_id, us.level);
    }

    return allSkills.map(skill => ({
      ...skill,
      level: userSkillMap.get(skill.id) || 0,
      owned: userSkillMap.has(skill.id),
    }));
  }

  // 获取功法详情
  getSkillDetail(skillId: string, userId?: string): SkillInfo {
    const skill = skillRepository.findById(skillId);
    if (!skill) {
      throw new NotFoundError('功法不存在');
    }

    let level = 0;
    let owned = false;
    if (userId) {
      level = skillRepository.getSkillLevel(userId, skillId);
      owned = level > 0;
    }

    return { ...skill, level, owned };
  }

  // 获取用户已学功法
  getUserSkills(userId: string): (SkillInfo & { level: number })[] {
    const userSkills = skillRepository.getUserSkills(userId);

    return userSkills.map(us => ({
      ...us,
      level: us.level,
    }));
  }

  // 学习功法
  learnSkill(userId: string, skillId: string): LearnSkillResult {
    const skill = skillRepository.findById(skillId);
    if (!skill) {
      throw new NotFoundError('功法不存在');
    }

    // 检查是否已学习
    if (skillRepository.hasSkill(userId, skillId)) {
      throw new ConflictError('您已学习该功法');
    }

    // 检查境界要求
    const cultivation = userRepository.getCultivation(userId);
    if (!cultivation) {
      throw new NotFoundError('用户修仙数据不存在');
    }

    if (cultivation.realm_level < skill.required_realm) {
      const requiredRealm = REALM_NAMES[skill.required_realm] || `境界${skill.required_realm}`;
      throw new ForbiddenError(`学习该功法需要达到 ${requiredRealm}`);
    }

    // 检查 VIP 要求
    if (skill.is_vip_only) {
      if (!vipRepository.isVipValid(userId)) {
        throw new ForbiddenError('该功法仅限 VIP 用户学习');
      }
    }

    const { withTransactionSync } = require('../models/database');

    return withTransactionSync(() => {
      // 检查货币是否足够
      if (skill.price > 0) {
        const currency = (skill as any).price_currency || 'copper';
        if (!userRepository.deductCurrency(userId, skill.price, currency)) {
          const currencyName = currency === 'silver' ? '银两' : currency === 'gold' ? '金锭' : '铜钱';
          throw new ValidationError(`${currencyName}不足，学习该功法需要 ${skill.price} ${currencyName}`);
        }
      }

      // 学习功法
      const userSkill = skillRepository.learnSkill(userId, skillId);

      return {
        skill: { ...skill, level: userSkill.level },
        message: `恭喜您学会了「${skill.name}」！`,
      };
    });
  }

  // 升级功法
  upgradeSkill(userId: string, skillId: string): LearnSkillResult {
    const skill = skillRepository.findById(skillId);
    if (!skill) {
      throw new NotFoundError('功法不存在');
    }

    // 检查是否已学习
    const currentLevel = skillRepository.getSkillLevel(userId, skillId);
    if (currentLevel === 0) {
      throw new NotFoundError('您尚未学习该功法');
    }

    // 检查等级上限
    const MAX_SKILL_LEVEL = 10;
    if (currentLevel >= MAX_SKILL_LEVEL) {
      throw new ConflictError(`功法已达最高等级 ${MAX_SKILL_LEVEL} 级`);
    }

    // 计算升级费用（每级递增）
    const upgradeCost = Math.floor(skill.price * currentLevel * 0.5);

    const { withTransactionSync } = require('../models/database');

    return withTransactionSync(() => {
      // 检查货币是否足够
      if (upgradeCost > 0) {
        const currency = (skill as any).price_currency || 'copper';
        if (!userRepository.deductCurrency(userId, upgradeCost, currency)) {
          const currencyName = currency === 'silver' ? '银两' : currency === 'gold' ? '金锭' : '铜钱';
          throw new ValidationError(`${currencyName}不足，升级需要 ${upgradeCost} ${currencyName}`);
        }
      }

      // 升级功法
      const userSkill = skillRepository.upgradeSkill(userId, skillId);
      if (!userSkill) {
        throw new ConflictError('升级失败');
      }

      return {
        skill: { ...skill, level: userSkill.level },
        message: `「${skill.name}」已升级至 ${userSkill.level} 级！`,
      };
    });
  }

  // 获取用户真气加成
  getQiBonuses(userId: string): Record<string, number> {
    return skillRepository.getAllQiBonuses(userId);
  }

  // 计算应用加成后的真气
  applyQiBonus(userId: string, baseQi: number, effectType: string): number {
    const bonus = skillRepository.getQiBonus(userId, effectType) + skillRepository.getQiBonus(userId, 'all');
    return Math.floor(baseQi * (1 + bonus));
  }
}

export const skillService = new SkillService();
