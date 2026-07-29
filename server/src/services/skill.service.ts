import { skillRepository, Skill, UserSkill } from '../models/skill.repository';
import { userRepository } from '../models/user.repository';
import { vipRepository } from '../models/vip.repository';
import { REALM_NAMES } from '../types';
import { withTransaction } from '../models/database';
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
  async getSkillShop(userId: string): Promise<SkillInfo[]> {
    const allSkills = await skillRepository.findAll();
    const userSkills = await skillRepository.getUserSkills(userId);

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
  async getSkillDetail(skillId: string, userId?: string): Promise<SkillInfo> {
    const skill = await skillRepository.findById(skillId);
    if (!skill) {
      throw new NotFoundError('功法不存在');
    }

    let level = 0;
    let owned = false;
    if (userId) {
      level = await skillRepository.getSkillLevel(userId, skillId);
      owned = level > 0;
    }

    return { ...skill, level, owned };
  }

  // 获取用户已学功法
  async getUserSkills(userId: string): Promise<(SkillInfo & { level: number })[]> {
    const userSkills = await skillRepository.getUserSkills(userId);

    return userSkills.map(us => ({
      ...us,
      level: us.level,
    }));
  }

  // 学习功法
  async learnSkill(userId: string, skillId: string): Promise<LearnSkillResult> {
    const skill = await skillRepository.findById(skillId);
    if (!skill) {
      throw new NotFoundError('功法不存在');
    }

    const owned = await skillRepository.hasSkill(userId, skillId);
    if (owned) {
      throw new ConflictError('您已学习该功法');
    }

    const cultivation = await userRepository.getCultivation(userId);
    if (!cultivation) {
      throw new NotFoundError('用户修仙数据不存在');
    }

    if (cultivation.realm_level < skill.required_realm) {
      const requiredRealm = REALM_NAMES[skill.required_realm] || `境界${skill.required_realm}`;
      throw new ForbiddenError(`学习该功法需要达到 ${requiredRealm}`);
    }

    if (skill.is_vip_only) {
      const isVip = await vipRepository.isVipValid(userId);
      if (!isVip) {
        throw new ForbiddenError('该功法仅限 VIP 用户学习');
      }
    }

    return await withTransaction(async (tx) => {
      // 检查货币是否足够
      if (skill.price > 0) {
        const currency = (skill as any).price_currency || 'copper';
        const deducted = await userRepository.deductCurrency(userId, skill.price, currency as 'copper' | 'silver' | 'gold');
        if (!deducted) {
          const currencyName = currency === 'silver' ? '银两' : currency === 'gold' ? '金锭' : '铜钱';
          throw new ValidationError(`${currencyName}不足，学习该功法需要 ${skill.price} ${currencyName}`);
        }
      }

      // 学习功法
      const { v4: uuidv4 } = await import('uuid');
      const id = uuidv4();
      const now = new Date().toISOString();
      await tx.run(
        `INSERT INTO user_skills (id, user_id, skill_id, level, acquired_at)
         VALUES (?, ?, ?, 1, ?)`,
        [id, userId, skillId, now]
      );
      const userSkill: UserSkill = { id, user_id: userId, skill_id: skillId, level: 1, acquired_at: now };

      return {
        skill: { ...skill, level: userSkill.level },
        message: `恭喜您学会了「${skill.name}」！`,
      };
    });
  }

  // 升级功法
  async upgradeSkill(userId: string, skillId: string): Promise<LearnSkillResult> {
    const skill = await skillRepository.findById(skillId);
    if (!skill) {
      throw new NotFoundError('功法不存在');
    }

    const currentLevel = await skillRepository.getSkillLevel(userId, skillId);
    if (currentLevel === 0) {
      throw new NotFoundError('您尚未学习该功法');
    }

    const MAX_SKILL_LEVEL = 10;
    if (currentLevel >= MAX_SKILL_LEVEL) {
      throw new ConflictError(`功法已达最高等级 ${MAX_SKILL_LEVEL} 级`);
    }

    const upgradeCost = Math.floor(skill.price * currentLevel * 0.5);

    return await withTransaction(async (tx) => {
      if (upgradeCost > 0) {
        const currency = (skill as any).price_currency || 'copper';
        const deducted = await userRepository.deductCurrency(userId, upgradeCost, currency as 'copper' | 'silver' | 'gold');
        if (!deducted) {
          const currencyName = currency === 'silver' ? '银两' : currency === 'gold' ? '金锭' : '铜钱';
          throw new ValidationError(`${currencyName}不足，升级需要 ${upgradeCost} ${currencyName}`);
        }
      }

      const upgradeResult = await tx.run(
        `UPDATE user_skills SET level = level + 1
         WHERE user_id = ? AND skill_id = ?`,
        [userId, skillId]
      );
      if (upgradeResult.changes === 0) {
        throw new ConflictError('升级失败');
      }
      const userSkill = (await tx.get(
        'SELECT * FROM user_skills WHERE user_id = ? AND skill_id = ?',
        [userId, skillId]
      )) as UserSkill;

      return {
        skill: { ...skill, level: userSkill.level },
        message: `「${skill.name}」已升级至 ${userSkill.level} 级！`,
      };
    });
  }

  // 获取用户真气加成
  async getQiBonuses(userId: string): Promise<Record<string, number>> {
    return await skillRepository.getAllQiBonuses(userId);
  }

  // 计算应用加成后的真气
  async applyQiBonus(userId: string, baseQi: number, effectType: string): Promise<number> {
    const exact = await skillRepository.getQiBonus(userId, effectType);
    const all = await skillRepository.getQiBonus(userId, 'all');
    const bonus = exact + all;
    return Math.floor(baseQi * (1 + bonus));
  }
}

export const skillService = new SkillService();