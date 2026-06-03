import { pillRepository, Pill, UserPill, PillEffect } from '../models/pill.repository';
import { userRepository } from '../models/user.repository';
import { NotFoundError, ValidationError, ConflictError } from '../utils/errors';

export interface PillInfo extends Pill {
  quantity?: number;
}

export interface ActiveEffectInfo {
  pill_id: string;
  pill_name: string;
  effect_type: string;
  effect_value: number;
  expires_at: string;
  remaining_hours: number;
}

export class PillService {
  // 获取丹药商店
  getPillShop(): Pill[] {
    return pillRepository.findAll();
  }

  // 获取丹药详情
  getPillDetail(pillId: string): Pill {
    const pill = pillRepository.findById(pillId);
    if (!pill) {
      throw new NotFoundError('丹药不存在');
    }
    return pill;
  }

  // 获取用户丹药库存
  getUserPills(userId: string): PillInfo[] {
    const userPills = pillRepository.getUserPills(userId);
    return userPills.map(up => ({
      ...up,
      quantity: up.quantity,
    }));
  }

  // 购买丹药
  buyPill(userId: string, pillId: string, quantity: number = 1): { pill: Pill; quantity: number; currency: any; message: string } {
    const pill = pillRepository.findById(pillId);
    if (!pill) {
      throw new NotFoundError('丹药不存在');
    }

    const currency = (pill as any).price_currency || 'copper';
    const totalCost = pill.price * quantity;

    const { withTransactionSync } = require('../models/database');

    return withTransactionSync(() => {
      if (!userRepository.deductCurrency(userId, totalCost, currency)) {
        const currencyName = currency === 'silver' ? '银两' : currency === 'gold' ? '金锭' : '铜钱';
        throw new ValidationError(`${currencyName}不足，购买 ${quantity} 个「${pill.name}」需要 ${totalCost} ${currencyName}`);
      }

      // 添加丹药到库存
      pillRepository.addUserPill(userId, pillId, quantity);

      return {
        pill,
        quantity,
        currency: userRepository.getCurrency(userId),
        message: `成功购买 ${quantity} 个「${pill.name}」`,
      };
    });
  }

  // 使用丹药
  usePill(userId: string, pillId: string): { effect: PillEffect; pill: Pill; message: string } {
    const pill = pillRepository.findById(pillId);
    if (!pill) {
      throw new NotFoundError('丹药不存在');
    }

    // 检查库存
    const quantity = pillRepository.getUserPillQuantity(userId, pillId);
    if (quantity <= 0) {
      throw new ConflictError('您没有该丹药');
    }

    const { withTransactionSync } = require('../models/database');

    return withTransactionSync(() => {
      // 使用丹药
      const success = pillRepository.useUserPill(userId, pillId);
      if (!success) {
        throw new ConflictError('使用丹药失败');
      }

      // 创建效果
      const effect = pillRepository.createPillEffect(userId, pillId, pill);

      return {
        effect,
        pill,
        message: `使用「${pill.name}」成功！效果持续 ${pill.duration_hours} 小时`,
      };
    });
  }

  // 获取用户当前生效的丹药效果
  getActiveEffects(userId: string): ActiveEffectInfo[] {
    // 先清理过期效果
    pillRepository.cleanExpiredEffects();

    const effects = pillRepository.getActiveEffectsWithDetails(userId);
    const now = new Date();

    return effects.map(e => ({
      pill_id: e.pill_id,
      pill_name: e.pill_name,
      effect_type: e.effect_type,
      effect_value: e.effect_value,
      expires_at: e.expires_at,
      remaining_hours: Math.max(0, (new Date(e.expires_at).getTime() - now.getTime()) / (1000 * 60 * 60)),
    }));
  }

  // 获取特定类型效果的加成值
  getEffectBonus(userId: string, effectType: string): number {
    return pillRepository.getEffectValue(userId, effectType);
  }

  // 应用丹药效果到真气计算
  applyPillBonus(userId: string, baseQi: number, effectType: string): number {
    const effectValue = pillRepository.getEffectValue(userId, effectType);
    if (effectValue <= 0) return baseQi;

    // effect_value 可能是倍数（如 2 表示翻倍）或加成（如 0.5 表示增加 50%）
    if (effectType === 'qi_double' || effectType === 'sleep_bonus') {
      return Math.floor(baseQi * effectValue);
    } else if (effectType === 'exercise_bonus') {
      return Math.floor(baseQi * effectValue);
    }

    return baseQi;
  }

  // 检查是否有天劫减免效果
  hasTribulationReduce(userId: string): { hasEffect: boolean; reduceRate: number } {
    const effectValue = pillRepository.getEffectValue(userId, 'tribulation_reduce');
    return {
      hasEffect: effectValue > 0,
      reduceRate: Math.min(effectValue, 1), // 最多减免 100%
    };
  }

  // 检查是否有突破简化效果
  hasBreakthroughEase(userId: string): { hasEffect: boolean; easeRate: number } {
    const effectValue = pillRepository.getEffectValue(userId, 'breakthrough_ease');
    return {
      hasEffect: effectValue > 0,
      easeRate: Math.min(effectValue, 0.5), // 最多简化 50%
    };
  }
}

export const pillService = new PillService();
