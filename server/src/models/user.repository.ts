import db, { TransactionWrapper } from './database';
import { v4 as uuidv4 } from 'uuid';
import { UserStatus } from '../types';
import { encrypt, decrypt, blindIndex } from '../utils/field-crypto';

export interface User {
  id: string;
  username: string;
  nickname: string | null;
  avatar: string | null;
  phone: string | null;
  email: string | null;
  password_hash: string;
  status: number;
  created_at: string;
  updated_at: string;
}

export interface UserCultivation {
  id: string;
  user_id: string;
  realm_level: number;
  realm_name: string;
  total_qi: number;
  current_qi: number;
  copper: number;
  silver: number;
  gold: number;
  stones: number;
  breakthrough_count: number;
  tribulation_count: number;
  last_tribulation_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface CurrencyBalance {
  copper: number;
  silver: number;
  gold: number;
  stones: number;
}

export interface CreateUserData {
  username: string;
  password_hash: string;
  nickname?: string;
  phone?: string;
  email?: string;
}

export class UserRepository {
  /** 解密行内的敏感字段（phone/email），供所有读取方法复用 */
  private decryptRow<T extends { phone?: string | null; email?: string | null } | null>(row: T): T {
    if (!row) return row;
    if (row.phone != null) row.phone = decrypt(row.phone);
    if (row.email != null) row.email = decrypt(row.email);
    return row;
  }

  // 创建用户
  async create(data: CreateUserData): Promise<User> {
    const id = uuidv4();
    const now = new Date().toISOString();

    await db.run(
      `INSERT INTO users (id, username, password_hash, nickname, phone, email, phone_hash, email_hash, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.username,
        data.password_hash,
        data.nickname || data.username,
        data.phone ? encrypt(data.phone) : null,
        data.email ? encrypt(data.email) : null,
        blindIndex(data.phone),
        blindIndex(data.email),
        UserStatus.ACTIVE,
        now,
        now,
      ]
    );

    return (await this.findById(id))!;
  }

  // 根据 ID 查找用户
  async findById(id: string): Promise<User | null> {
    return this.decryptRow(await db.get('SELECT * FROM users WHERE id = ?', [id]));
  }

  // 根据用户名查找用户
  async findByUsername(username: string): Promise<User | null> {
    return this.decryptRow(await db.get('SELECT * FROM users WHERE username = ?', [username]));
  }

  // 根据手机号查找用户（走盲索引）
  async findByPhone(phone: string): Promise<User | null> {
    return this.decryptRow(await db.get('SELECT * FROM users WHERE phone_hash = ?', [blindIndex(phone)]));
  }

  // 根据邮箱查找用户（走盲索引）
  async findByEmail(email: string): Promise<User | null> {
    return this.decryptRow(await db.get('SELECT * FROM users WHERE email_hash = ?', [blindIndex(email)]));
  }

  // 获取所有用户（分页）
  async findAll(limit: number = 50, offset: number = 0): Promise<User[]> {
    const rows = await db.all('SELECT * FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?', [limit, offset]) as User[];
    return rows.map(r => this.decryptRow(r));
  }

  // 统计用户总数
  async count(): Promise<number> {
    const result = await db.get('SELECT COUNT(*) as count FROM users') as { count: string };
    return parseInt(result.count, 10);
  }

  // 更新用户
  async update(id: string, data: Partial<User>): Promise<User | null> {
    const fields: string[] = [];
    const values: any[] = [];

    if (data.nickname !== undefined) {
      fields.push(`nickname = ?`);
      values.push(data.nickname);
    }
    if (data.avatar !== undefined) {
      fields.push(`avatar = ?`);
      values.push(data.avatar);
    }
    if (data.phone !== undefined) {
      fields.push(`phone = ?`);
      values.push(data.phone ? encrypt(data.phone) : null);
      fields.push(`phone_hash = ?`);
      values.push(blindIndex(data.phone));
    }
    if (data.email !== undefined) {
      fields.push(`email = ?`);
      values.push(data.email ? encrypt(data.email) : null);
      fields.push(`email_hash = ?`);
      values.push(blindIndex(data.email));
    }
    if (data.status !== undefined) {
      fields.push(`status = ?`);
      values.push(data.status);
    }

    if (fields.length === 0) return await this.findById(id);

    fields.push(`updated_at = ?`);
    values.push(new Date().toISOString());
    values.push(id);

    await db.run(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
    return await this.findById(id);
  }

  // 专门更新密码哈希
  async updatePassword(id: string, passwordHash: string): Promise<void> {
    await db.run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [passwordHash, new Date().toISOString(), id]);
  }

  // 删除用户
  async delete(id: string): Promise<boolean> {
    const result = await db.run('DELETE FROM users WHERE id = ?', [id]);
    return result.changes > 0;
  }

  // 获取用户修仙数据
  async getCultivation(userId: string, tx?: TransactionWrapper): Promise<UserCultivation | null> {
    if (tx) {
      return await tx.get('SELECT * FROM user_cultivation WHERE user_id = ?', [userId]);
    }
    return await db.get('SELECT * FROM user_cultivation WHERE user_id = ?', [userId]);
  }

  // 创建用户修仙数据
  async createCultivation(userId: string): Promise<UserCultivation> {
    const id = uuidv4();
    const now = new Date().toISOString();

    await db.run(
      `INSERT INTO user_cultivation (id, user_id, realm_level, realm_name, total_qi, current_qi, copper, silver, gold, stones, created_at, updated_at)
       VALUES (?, ?, 0, '凡人', 0, 0, 500, 0, 0, 100, ?, ?)`,
      [id, userId, now, now]
    );
    return (await this.getCultivation(userId))!;
  }

  // 更新用户修仙数据
  async updateCultivation(userId: string, data: Partial<UserCultivation>, tx?: TransactionWrapper): Promise<UserCultivation | null> {
    const fields: string[] = [];
    const values: any[] = [];

    if (data.realm_level !== undefined) {
      fields.push(`realm_level = ?`);
      values.push(data.realm_level);
    }
    if (data.realm_name !== undefined) {
      fields.push(`realm_name = ?`);
      values.push(data.realm_name);
    }
    if (data.total_qi !== undefined) {
      fields.push(`total_qi = ?`);
      values.push(data.total_qi);
    }
    if (data.current_qi !== undefined) {
      fields.push(`current_qi = ?`);
      values.push(data.current_qi);
    }
    if (data.breakthrough_count !== undefined) {
      fields.push(`breakthrough_count = ?`);
      values.push(data.breakthrough_count);
    }
    if (data.tribulation_count !== undefined) {
      fields.push(`tribulation_count = ?`);
      values.push(data.tribulation_count);
    }
    if (data.last_tribulation_date !== undefined) {
      fields.push(`last_tribulation_date = ?`);
      values.push(data.last_tribulation_date);
    }

    if (fields.length === 0) return await this.getCultivation(userId, tx);

    fields.push(`updated_at = ?`);
    values.push(new Date().toISOString());
    values.push(userId);

    if (tx) {
      await tx.run(`UPDATE user_cultivation SET ${fields.join(', ')} WHERE user_id = ?`, values);
    } else {
      await db.run(`UPDATE user_cultivation SET ${fields.join(', ')} WHERE user_id = ?`, values);
    }
    return await this.getCultivation(userId, tx);
  }

  // 获取排行榜用户列表
  async getLeaderboard(limit: number = 100, offset: number = 0): Promise<(User & UserCultivation)[]> {
    const rows = await db.all(
      `SELECT u.*, uc.realm_level, uc.realm_name, uc.total_qi, uc.current_qi, uc.breakthrough_count
       FROM users u
       JOIN user_cultivation uc ON u.id = uc.user_id
       WHERE u.status = ?
       ORDER BY uc.realm_level DESC, uc.total_qi DESC
       LIMIT ? OFFSET ?`,
      [UserStatus.ACTIVE, limit, offset]
    ) as (User & UserCultivation)[];
    return rows.map(r => this.decryptRow(r) as User & UserCultivation);
  }

  // 获取用户灵石（保留兼容）
  async getStones(userId: string, tx?: TransactionWrapper): Promise<number> {
    if (tx) {
      const result = await tx.get('SELECT stones FROM user_cultivation WHERE user_id = ?', [userId]) as { stones: number } | undefined;
      return result?.stones ?? 0;
    }
    const result = await db.get('SELECT stones FROM user_cultivation WHERE user_id = ?', [userId]) as { stones: number } | undefined;
    return result?.stones ?? 0;
  }

  // 获取用户货币余额
  async getCurrency(userId: string): Promise<CurrencyBalance> {
    const result = await db.get(
      'SELECT copper, silver, gold, stones FROM user_cultivation WHERE user_id = ?',
      [userId]
    ) as CurrencyBalance | undefined;
    return result ?? { copper: 0, silver: 0, gold: 0, stones: 0 };
  }

  // 添加铜钱（原子操作）
  async addCopper(userId: string, amount: number, tx?: TransactionWrapper): Promise<number> {
    if (tx) {
      await tx.run('UPDATE user_cultivation SET copper = copper + ?, updated_at = ? WHERE user_id = ?', [amount, new Date().toISOString(), userId]);
    } else {
      await db.run('UPDATE user_cultivation SET copper = copper + ?, updated_at = ? WHERE user_id = ?', [amount, new Date().toISOString(), userId]);
    }
    return (await this.getCurrency(userId)).copper;
  }

  // 添加银两（原子操作）
  async addSilver(userId: string, amount: number, tx?: TransactionWrapper): Promise<number> {
    if (tx) {
      await tx.run('UPDATE user_cultivation SET silver = silver + ?, updated_at = ? WHERE user_id = ?', [amount, new Date().toISOString(), userId]);
    } else {
      await db.run('UPDATE user_cultivation SET silver = silver + ?, updated_at = ? WHERE user_id = ?', [amount, new Date().toISOString(), userId]);
    }
    return (await this.getCurrency(userId)).silver;
  }

  // 添加金锭（原子操作）
  async addGold(userId: string, amount: number, tx?: TransactionWrapper): Promise<number> {
    if (tx) {
      await tx.run('UPDATE user_cultivation SET gold = gold + ?, updated_at = ? WHERE user_id = ?', [amount, new Date().toISOString(), userId]);
    } else {
      await db.run('UPDATE user_cultivation SET gold = gold + ?, updated_at = ? WHERE user_id = ?', [amount, new Date().toISOString(), userId]);
    }
    return (await this.getCurrency(userId)).gold;
  }

  // 添加灵石（原子操作）
  async addStones(userId: string, amount: number, tx?: TransactionWrapper): Promise<number> {
    if (tx) {
      await tx.run('UPDATE user_cultivation SET stones = stones + ?, updated_at = ? WHERE user_id = ?', [amount, new Date().toISOString(), userId]);
    } else {
      await db.run('UPDATE user_cultivation SET stones = stones + ?, updated_at = ? WHERE user_id = ?', [amount, new Date().toISOString(), userId]);
    }
    return await this.getStones(userId, tx);
  }

  // 扣除铜钱（返回是否成功，原子操作）
  async deductCopper(userId: string, amount: number): Promise<boolean> {
    const result = await db.run(
      'UPDATE user_cultivation SET copper = copper - ?, updated_at = ? WHERE user_id = ? AND copper >= ?',
      [amount, new Date().toISOString(), userId, amount]
    );
    return result.changes > 0;
  }

  // 扣除银两（返回是否成功，原子操作）
  async deductSilver(userId: string, amount: number): Promise<boolean> {
    const result = await db.run(
      'UPDATE user_cultivation SET silver = silver - ?, updated_at = ? WHERE user_id = ? AND silver >= ?',
      [amount, new Date().toISOString(), userId, amount]
    );
    return result.changes > 0;
  }

  // 扣除金锭（返回是否成功，原子操作）
  async deductGold(userId: string, amount: number): Promise<boolean> {
    const result = await db.run(
      'UPDATE user_cultivation SET gold = gold - ?, updated_at = ? WHERE user_id = ? AND gold >= ?',
      [amount, new Date().toISOString(), userId, amount]
    );
    return result.changes > 0;
  }

  // 按货币类型扣除（通用方法）
  async deductCurrency(userId: string, amount: number, currency: 'copper' | 'silver' | 'gold'): Promise<boolean> {
    switch (currency) {
      case 'copper': return await this.deductCopper(userId, amount);
      case 'silver': return await this.deductSilver(userId, amount);
      case 'gold': return await this.deductGold(userId, amount);
    }
  }

  // ==================== 给其他模块复用的纯查询方法 ====================

  /** 用 username 列表查 id（@mention 解析用） */
  async findIdsByUsernames(usernames: string[]): Promise<{ id: string; username: string }[]> {
    if (usernames.length === 0) return [];
    const placeholders = usernames.map(() => '?').join(',');
    return (await db.all(
      `SELECT id, username FROM users WHERE username IN (${placeholders})`,
      usernames
    )) as { id: string; username: string }[];
  }

  /** 更新最近活跃时间（presence 用） */
  async touchLastSeen(userId: string): Promise<void> {
    await db.run(
      `UPDATE user_cultivation SET last_seen_at = ? WHERE user_id = ?`,
      [new Date().toISOString(), userId]
    );
  }

  /** 取用户昵称（消息通知用） */
  async getNickname(userId: string): Promise<string | null> {
    const row = (await db.get(
      'SELECT nickname FROM users WHERE id = ?',
      [userId]
    )) as { nickname: string | null } | undefined;
    return row?.nickname ?? null;
  }

  /** 批量取 last_seen_at（presence 用） */
  async getLastSeenBatch(userIds: string[]): Promise<{ user_id: string; last_seen_at: string | null }[]> {
    if (userIds.length === 0) return [];
    const placeholders = userIds.map(() => '?').join(',');
    return (await db.all(
      `SELECT user_id, last_seen_at FROM user_cultivation WHERE user_id IN (${placeholders})`,
      userIds
    )) as { user_id: string; last_seen_at: string | null }[];
  }

  /** 取用户 + 修炼资料详情（好友 profile 用） */
  async getProfile(userId: string): Promise<any> {
    return (await db.get(
      `SELECT u.id as user_id, u.username, u.nickname, u.avatar, u.created_at,
              uc.realm_level, uc.realm_name, uc.total_qi, uc.copper, uc.last_seen_at
       FROM users u
       LEFT JOIN user_cultivation uc ON u.id = uc.user_id
       WHERE u.id = ?`,
      [userId]
    ));
  }

  // 原子增加真气（避免竞态条件）
  async addQi(userId: string, qiDelta: number, tx?: TransactionWrapper): Promise<void> {
    const sql = 'UPDATE user_cultivation SET total_qi = total_qi + ?, current_qi = current_qi + ?, updated_at = ? WHERE user_id = ?';
    const params = [qiDelta, qiDelta, new Date().toISOString(), userId];
    if (tx) {
      await tx.run(sql, params);
    } else {
      await db.run(sql, params);
    }
  }

  // 扣除灵石（保留兼容，原子操作）
  async deductStones(userId: string, amount: number): Promise<boolean> {
    const result = await db.run(
      'UPDATE user_cultivation SET stones = stones - ?, updated_at = ? WHERE user_id = ? AND stones >= ?',
      [amount, new Date().toISOString(), userId, amount]
    );
    return result.changes > 0;
  }
}

export const userRepository = new UserRepository();
