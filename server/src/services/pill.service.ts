import { pillRepository, Pill, UserPill, PillEffect } from '../models/pill.repository';
import { userRepository } from '../models/user.repository';
import { withTransaction } from '../models/database';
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
  async getPillShop(): Promise<Pill[]> {
    return await pillRepository.findAll();
  }

  // 获取丹药详情
  async getPillDetail(pillId: string): Promise<Pill> {
    const pill = await pillRepository.findById(pillId);
    if (!pill) {
      throw new NotFoundError('丹药不存在');
    }
    return pill;
  }

  // 获取用户丹药库存
  async getUserPills(userId: string): Promise<PillInfo[]> {
    const userPills = await pillRepository.getUserPills(userId);
    return userPills.map(up => ({
      ...up,
      quantity: up.quantity,
    }));
  }

  // 购买丹药
  async buyPill(
    userId: string,
    pillId: string,
    quantity: number = 1
  ): Promise<{ pill: Pill; quantity: number; currency: any; message: string }> {
    const pill = await pillRepository.findById(pillId);
    if (!pill) {
      throw new NotFoundError('丹药不存在');
    }

    const currency = (pill as any).price_currency || 'copper';
    const totalCost = pill.price * quantity;

    return await withTransaction(async (tx) => {
      const deducted = await userRepository.deductCurrency(userId, totalCost, currency as 'copper' | 'silver' | 'gold');
      if (!deducted) {
        const currencyName = currency === 'silver' ? '银两' : currency === 'gold' ? '金锭' : '铜钱';
        throw new ValidationError(`${currencyName}不足，购买 ${quantity} 个「${pill.name}」需要 ${totalCost} ${currencyName}`);
      }

      // 添加丹药到库存
      const existing = (await tx.get(
        'SELECT * FROM user_pills WHERE user_id = ? AND pill_id = ?',
        [userId, pillId]
      )) as UserPill | null;

      const now = new Date().toISOString();
      if (existing) {
        await tx.run(
          `UPDATE user_pills SET quantity = quantity + ?, updated_at = ?
           WHERE user_id = ? AND pill_id = ?`,
          [quantity, now, userId, pillId]
        );
      } else {
        const { v4: uuidv4 } = await import('uuid');
        await tx.run(
          `INSERT INTO user_pills (id, user_id, pill_id, quantity, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [uuidv4(), userId, pillId, quantity, now, now]
        );
      }

      const freshCurrency = await userRepository.getCurrency(userId);
      return {
        pill,
        quantity,
        currency: freshCurrency,
        message: `成功购买 ${quantity} 个「${pill.name}」`,
      };
    });
  }

  // 使用丹药
  async usePill(userId: string, pillId: string): Promise<{ effect: PillEffect; pill: Pill; message: string }> {
    const pill = await pillRepository.findById(pillId);
    if (!pill) {
      throw new NotFoundError('丹药不存在');
    }

    const quantity = await pillRepository.getUserPillQuantity(userId, pillId);
    if (quantity <= 0) {
      throw new ConflictError('您没有该丹药');
    }

    return await withTransaction(async (tx) => {
      // 使用丹药（原子操作）
      const useResult = await tx.run(
        `UPDATE user_pills SET quantity = quantity - 1, updated_at = ?
         WHERE user_id = ? AND pill_id = ? AND quantity > 0`,
        [new Date().toISOString(), userId, pillId]
      );
      if (useResult.changes <= 0) {
        throw new ConflictError('使用丹药失败');
      }

      // 创建效果：同类型效果刷新而非叠加
      const now = new Date();
      const expiresAt = new Date(now.getTime() + pill.duration_hours * 60 * 60 * 1000);

      const existing = (await tx.get(
        `SELECT id FROM pill_effects
         WHERE user_id = ? AND effect_type = ? AND expires_at > ?`,
        [userId, pill.effect_type, now.toISOString()]
      )) as { id: string } | null;

      let effect: PillEffect;
      if (existing) {
        await tx.run(
          `UPDATE pill_effects SET effect_value = ?, expires_at = ?, pill_id = ? WHERE id = ?`,
          [pill.effect_value, expiresAt.toISOString(), pillId, existing.id]
        );
        effect = {
          id: existing.id,
          user_id: userId,
          pill_id: pillId,
          effect_type: pill.effect_type,
          effect_value: pill.effect_value,
          expires_at: expiresAt.toISOString(),
          created_at: now.toISOString(),
        };
      } else {
        const { v4: uuidv4 } = await import('uuid');
        const id = uuidv4();
        await tx.run(
          `INSERT INTO pill_effects (id, user_id, pill_id, effect_type, effect_value, expires_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, userId, pillId, pill.effect_type, pill.effect_value, expiresAt.toISOString(), now.toISOString()]
        );
        effect = {
          id,
          user_id: userId,
          pill_id: pillId,
          effect_type: pill.effect_type,
          effect_value: pill.effect_value,
          expires_at: expiresAt.toISOString(),
          created_at: now.toISOString(),
        };
      }

      return {
        effect,
        pill,
        message: `使用「${pill.name}」成功！效果持续 ${pill.duration_hours} 小时`,
      };
    });
  }

  // 获取用户当前生效的丹药效果
  async getActiveEffects(userId: string): Promise<ActiveEffectInfo[]> {
    await pillRepository.cleanExpiredEffects();

    const effects = await pillRepository.getActiveEffectsWithDetails(userId);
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
  async getEffectBonus(userId: string, effectType: string): Promise<number> {
    return await pillRepository.getEffectValue(userId, effectType);
  }

  // 应用丹药效果到真气计算
  async applyPillBonus(userId: string, baseQi: number, effectType: string): Promise<number> {
    const effectValue = await pillRepository.getEffectValue(userId, effectType);
    if (effectValue <= 0) return baseQi;

    if (effectType === 'qi_double' || effectType === 'sleep_bonus') {
      return Math.floor(baseQi * effectValue);
    } else if (effectType === 'exercise_bonus') {
      return Math.floor(baseQi * effectValue);
    }

    return baseQi;
  }

  // 检查是否有天劫减免效果
  async hasTribulationReduce(userId: string): Promise<{ hasEffect: boolean; reduceRate: number }> {
    const effectValue = await pillRepository.getEffectValue(userId, 'tribulation_reduce');
    return {
      hasEffect: effectValue > 0,
      reduceRate: Math.min(effectValue, 1),
    };
  }

  // 检查是否有突破简化效果
  async hasBreakthroughEase(userId: string): Promise<{ hasEffect: boolean; easeRate: number }> {
    const effectValue = await pillRepository.getEffectValue(userId, 'breakthrough_ease');
    return {
      hasEffect: effectValue > 0,
      easeRate: Math.min(effectValue, 0.5),
    };
  }
}

export const pillService = new PillService();