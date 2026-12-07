import db, { TransactionWrapper } from './database';
import { v4 as uuidv4 } from 'uuid';

/**
 * 武侠境界仓储（Phase 3.1）
 *
 * 对应表 user_wuxing_realm：记录武侠阶层、修为、破境心得。
 */

export interface WuxingRealmState {
  id: string;
  user_id: string;
  realm_level: number;
  realm_name: string;
  stage: string;
  cultivation_exp: number;
  insight: number;
  breakthrough_attempts: number;
  success_count: number;
  fail_count: number;
  last_breakthrough_at: string | null;
  created_at: string;
  updated_at: string;
}

/** 突破记录 */
export interface RealmBreakthroughRecord {
  id: string;
  user_id: string;
  from_realm: number;
  to_realm: number;
  success: number;
  roll: number;
  rate: number;
  cost_exp: number;
  lost_exp: number;
  insight_gained: number;
  created_at: string;
}

export class WuxingRealmRepository {
  /** 查找用户的境界状态，不存在则创建 */
  async findOrCreate(userId: string, tx?: TransactionWrapper): Promise<WuxingRealmState> {
    const existing = await this.findByUser(userId, tx);
    if (existing) return existing;

    const id = uuidv4();
    const now = new Date().toISOString();
    const sql = `
      INSERT INTO user_wuxing_realm
        (id, user_id, realm_level, realm_name, stage, cultivation_exp, insight,
         breakthrough_attempts, success_count, fail_count, last_breakthrough_at, created_at, updated_at)
      VALUES (?, ?, 0, '凡人', 'dantian', 0, 0, 0, 0, 0, NULL, ?, ?)
      ON DUPLICATE KEY UPDATE id = id
    `;
    if (tx) {
      await tx.run(sql, [id, userId, now, now]);
    } else {
      await db.run(sql, [id, userId, now, now]);
    }
    return (await this.findByUser(userId, tx))!;
  }

  /** 查找用户的境界状态 */
  async findByUser(userId: string, tx?: TransactionWrapper): Promise<WuxingRealmState | null> {
    const sql = 'SELECT * FROM user_wuxing_realm WHERE user_id = ?';
    if (tx) {
      return (await tx.get(sql, [userId])) as WuxingRealmState | null;
    }
    return (await db.get(sql, [userId])) as WuxingRealmState | null;
  }

  /**
   * 消耗修为（用于突破）
   * @returns 实际扣除的修为（不足时返回实际可扣数量）
   */
  async consumeExp(userId: string, amount: number, tx?: TransactionWrapper): Promise<number> {
    const state = await this.findByUser(userId, tx);
    if (!state) return 0;
    const actual = Math.min(state.cultivation_exp, amount);
    if (actual <= 0) return 0;

    const sql = 'UPDATE user_wuxing_realm SET cultivation_exp = cultivation_exp - ? WHERE user_id = ?';
    if (tx) {
      await tx.run(sql, [actual, userId]);
    } else {
      await db.run(sql, [actual, userId]);
    }
    return actual;
  }

  /** 增加修为 */
  async addExp(userId: string, amount: number, tx?: TransactionWrapper): Promise<void> {
    if (amount <= 0) return;
    const sql = 'UPDATE user_wuxing_realm SET cultivation_exp = cultivation_exp + ? WHERE user_id = ?';
    if (tx) {
      await tx.run(sql, [amount, userId]);
    } else {
      await db.run(sql, [amount, userId]);
    }
  }

  /** 突破成功：升阶并记录 */
  async applySuccess(
    userId: string,
    fromRealm: number,
    toRealm: number,
    realmName: string,
    stage: string,
    tx?: TransactionWrapper
  ): Promise<void> {
    const now = new Date().toISOString();
    const sql = `
      UPDATE user_wuxing_realm
      SET realm_level = ?, realm_name = ?, stage = ?,
          breakthrough_attempts = breakthrough_attempts + 1,
          success_count = success_count + 1,
          last_breakthrough_at = ?, updated_at = ?
      WHERE user_id = ?
    `;
    const params = [toRealm, realmName, stage, now, now, userId];
    if (tx) {
      await tx.run(sql, params);
    } else {
      await db.run(sql, params);
    }
  }

  /** 突破失败：记录尝试次数与心得 */
  async applyFailure(
    userId: string,
    fromRealm: number,
    insightGained: number,
    tx?: TransactionWrapper
  ): Promise<void> {
    const now = new Date().toISOString();
    const sql = `
      UPDATE user_wuxing_realm
      SET breakthrough_attempts = breakthrough_attempts + 1,
          fail_count = fail_count + 1,
          insight = insight + ?,
          last_breakthrough_at = ?, updated_at = ?
      WHERE user_id = ?
    `;
    const params = [insightGained, now, now, userId];
    if (tx) {
      await tx.run(sql, params);
    } else {
      await db.run(sql, params);
    }
  }

  /** 写入突破历史 */
  async addBreakthroughRecord(
    record: Omit<RealmBreakthroughRecord, 'id' | 'created_at' | 'success'> & { success: boolean | number },
    tx?: TransactionWrapper
  ): Promise<void> {
    const sql = `
      INSERT INTO user_realm_breakthroughs
        (id, user_id, from_realm, to_realm, success, roll, rate, cost_exp, lost_exp, insight_gained, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const params = [
      uuidv4(), record.user_id, record.from_realm, record.to_realm,
      record.success ? 1 : 0, record.roll, record.rate,
      record.cost_exp, record.lost_exp, record.insight_gained,
      new Date().toISOString(),
    ];
    if (tx) {
      await tx.run(sql, params);
    } else {
      await db.run(sql, params);
    }
  }

  /** 读取突破历史（倒序） */
  async findBreakthroughHistory(userId: string, limit = 20): Promise<RealmBreakthroughRecord[]> {
    return (await db.all(
      'SELECT * FROM user_realm_breakthroughs WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
      [userId, limit]
    )) as RealmBreakthroughRecord[];
  }
}

export const wuxingRealmRepository = new WuxingRealmRepository();
