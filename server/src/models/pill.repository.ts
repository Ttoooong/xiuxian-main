import db from './database';
import { v4 as uuidv4 } from 'uuid';

export interface Pill {
  id: string;
  name: string;
  description: string | null;
  effect_type: string; // qi_double, breakthrough_ease, tribulation_reduce, exercise_bonus, sleep_bonus
  effect_value: number;
  duration_hours: number;
  price: number;
  created_at: string;
}

export interface UserPill {
  id: string;
  user_id: string;
  pill_id: string;
  quantity: number;
  created_at: string;
  updated_at: string;
}

export interface PillEffect {
  id: string;
  user_id: string;
  pill_id: string;
  effect_type: string;
  effect_value: number;
  expires_at: string;
  created_at: string;
}

export class PillRepository {
  // 获取所有丹药
  async findAll(): Promise<Pill[]> {
    return (await db.all('SELECT * FROM pills ORDER BY price ASC')) as Pill[];
  }

  // 根据 ID 获取丹药
  async findById(id: string): Promise<Pill | null> {
    return (await db.get('SELECT * FROM pills WHERE id = ?', [id])) as Pill | null;
  }

  // 获取用户丹药库存
  async getUserPills(userId: string): Promise<(UserPill & Pill)[]> {
    return (await db.all(
      `SELECT up.*, p.name as pill_name, p.description, p.effect_type, p.effect_value, p.duration_hours, p.price, up.created_at as purchased_at
       FROM user_pills up
       JOIN pills p ON up.pill_id = p.id
       WHERE up.user_id = ? AND up.quantity > 0
       ORDER BY up.updated_at DESC`,
      [userId]
    )) as (UserPill & Pill)[];
  }

  // 获取用户特定丹药数量
  async getUserPillQuantity(userId: string, pillId: string): Promise<number> {
    const result = (await db.get(
      'SELECT quantity FROM user_pills WHERE user_id = ? AND pill_id = ?',
      [userId, pillId]
    )) as { quantity: number } | undefined;
    return result?.quantity || 0;
  }

  // 添加丹药到用户库存
  async addUserPill(userId: string, pillId: string, quantity: number = 1): Promise<UserPill> {
    if (quantity < 1) throw new Error('数量必须大于0');
    const existing = (await db.get(
      'SELECT * FROM user_pills WHERE user_id = ? AND pill_id = ?',
      [userId, pillId]
    )) as UserPill | undefined;
    const now = new Date().toISOString();

    if (existing) {
      // 更新数量
      await db.run(
        `UPDATE user_pills SET quantity = quantity + ?, updated_at = ?
         WHERE user_id = ? AND pill_id = ?`,
        [quantity, now, userId, pillId]
      );
      return { ...existing, quantity: existing.quantity + quantity, updated_at: now };
    } else {
      // 创建新记录
      const id = uuidv4();
      await db.run(
        `INSERT INTO user_pills (id, user_id, pill_id, quantity, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, userId, pillId, quantity, now, now]
      );
      return { id, user_id: userId, pill_id: pillId, quantity, created_at: now, updated_at: now };
    }
  }

  // 使用丹药（原子操作，防止负数库存）
  async useUserPill(userId: string, pillId: string): Promise<boolean> {
    const result = await db.run(
      `UPDATE user_pills SET quantity = quantity - 1, updated_at = ?
       WHERE user_id = ? AND pill_id = ? AND quantity > 0`,
      [new Date().toISOString(), userId, pillId]
    );
    return result.changes > 0;
  }

  // 创建丹药效果（同类型效果刷新而非叠加）
  async createPillEffect(userId: string, pillId: string, pill: Pill): Promise<PillEffect> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + pill.duration_hours * 60 * 60 * 1000);

    // 检查是否已有同类型活跃效果，有则刷新
    const existing = (await db.get(
      `SELECT id FROM pill_effects
       WHERE user_id = ? AND effect_type = ? AND expires_at > ?`,
      [userId, pill.effect_type, now.toISOString()]
    )) as { id: string } | undefined;

    if (existing) {
      await db.run(
        `UPDATE pill_effects SET effect_value = ?, expires_at = ?, pill_id = ? WHERE id = ?`,
        [pill.effect_value, expiresAt.toISOString(), pillId, existing.id]
      );
      return {
        id: existing.id,
        user_id: userId,
        pill_id: pillId,
        effect_type: pill.effect_type,
        effect_value: pill.effect_value,
        expires_at: expiresAt.toISOString(),
        created_at: now.toISOString(),
      };
    }

    const id = uuidv4();
    await db.run(
      `INSERT INTO pill_effects (id, user_id, pill_id, effect_type, effect_value, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, userId, pillId, pill.effect_type, pill.effect_value, expiresAt.toISOString(), now.toISOString()]
    );

    return {
      id,
      user_id: userId,
      pill_id: pillId,
      effect_type: pill.effect_type,
      effect_value: pill.effect_value,
      expires_at: expiresAt.toISOString(),
      created_at: now.toISOString(),
    };
  }

  // 获取用户当前生效的丹药效果
  async getActiveEffects(userId: string): Promise<PillEffect[]> {
    const now = new Date().toISOString();
    return (await db.all(
      `SELECT * FROM pill_effects
       WHERE user_id = ? AND expires_at > ?
       ORDER BY expires_at ASC`,
      [userId, now]
    )) as PillEffect[];
  }

  // 获取用户特定类型的效果值
  async getEffectValue(userId: string, effectType: string): Promise<number> {
    const now = new Date().toISOString();
    const result = (await db.get(
      `SELECT COALESCE(SUM(effect_value), 0) as total_value
       FROM pill_effects
       WHERE user_id = ? AND effect_type = ? AND expires_at > ?`,
      [userId, effectType, now]
    )) as { total_value: number | string } | undefined;
    const v = result?.total_value;
    if (v === null || v === undefined) return 0;
    return typeof v === 'string' ? parseFloat(v) : v;
  }

  // 清理过期效果
  async cleanExpiredEffects(): Promise<void> {
    const now = new Date().toISOString();
    await db.run('DELETE FROM pill_effects WHERE expires_at <= ?', [now]);
  }

  // 获取用户效果详情（含丹药名称）
  async getActiveEffectsWithDetails(userId: string): Promise<(PillEffect & { pill_name: string })[]> {
    const now = new Date().toISOString();
    return (await db.all(
      `SELECT pe.*, p.name as pill_name
       FROM pill_effects pe
       JOIN pills p ON pe.pill_id = p.id
       WHERE pe.user_id = ? AND pe.expires_at > ?
       ORDER BY pe.expires_at ASC`,
      [userId, now]
    )) as (PillEffect & { pill_name: string })[];
  }
}

export const pillRepository = new PillRepository();