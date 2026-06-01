import db, { TransactionWrapper } from './database';
import { v4 as uuidv4 } from 'uuid';
import { UserStatus } from '../types';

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

// 货币换算常量
export const CURRENCY_RATES = {
  COPPER_PER_SILVER: 1000,
  SILVER_PER_GOLD: 100,
} as const;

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
  // 创建用户
  create(data: CreateUserData): User {
    const id = uuidv4();
    const now = new Date().toISOString();
    
    const stmt = db.prepare(`
      INSERT INTO users (id, username, password_hash, nickname, phone, email, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id, 
      data.username, 
      data.password_hash, 
      data.nickname || data.username,
      data.phone || null,
      data.email || null,
      UserStatus.ACTIVE,
      now,
      now
    );

    return this.findById(id)!;
  }

  // 根据 ID 查找用户
  findById(id: string): User | null {
    const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
    return stmt.get(id) as User | null;
  }

  // 根据用户名查找用户
  findByUsername(username: string): User | null {
    const stmt = db.prepare('SELECT * FROM users WHERE username = ?');
    return stmt.get(username) as User | null;
  }

  // 根据手机号查找用户
  findByPhone(phone: string): User | null {
    const stmt = db.prepare('SELECT * FROM users WHERE phone = ?');
    return stmt.get(phone) as User | null;
  }

  // 根据邮箱查找用户
  findByEmail(email: string): User | null {
    const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
    return stmt.get(email) as User | null;
  }

  // 获取所有用户（分页）
  findAll(limit: number = 50, offset: number = 0): User[] {
    const stmt = db.prepare('SELECT * FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?');
    return stmt.all(limit, offset) as User[];
  }

  // 统计用户总数
  count(): number {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM users');
    const result = stmt.get() as { count: number };
    return result.count;
  }

  // 更新用户
  update(id: string, data: Partial<User>): User | null {
    const fields: string[] = [];
    const values: any[] = [];

    if (data.nickname !== undefined) {
      fields.push('nickname = ?');
      values.push(data.nickname);
    }
    if (data.avatar !== undefined) {
      fields.push('avatar = ?');
      values.push(data.avatar);
    }
    if (data.phone !== undefined) {
      fields.push('phone = ?');
      values.push(data.phone);
    }
    if (data.email !== undefined) {
      fields.push('email = ?');
      values.push(data.email);
    }
    if (data.status !== undefined) {
      fields.push('status = ?');
      values.push(data.status);
    }

    if (fields.length === 0) return this.findById(id);

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);

    return this.findById(id);
  }

  // 删除用户
  delete(id: string): boolean {
    const stmt = db.prepare('DELETE FROM users WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  // 获取用户修仙数据
  getCultivation(userId: string, tx?: TransactionWrapper): UserCultivation | null {
    if (tx) {
      return tx.get('SELECT * FROM user_cultivation WHERE user_id = ?', [userId]) as UserCultivation | null;
    }
    const stmt = db.prepare('SELECT * FROM user_cultivation WHERE user_id = ?');
    return stmt.get(userId) as UserCultivation | null;
  }

  // 创建用户修仙数据
  createCultivation(userId: string): UserCultivation {
    const id = uuidv4();
    const now = new Date().toISOString();
    
    const stmt = db.prepare(`
      INSERT INTO user_cultivation (id, user_id, realm_level, realm_name, total_qi, current_qi, copper, silver, gold, stones, created_at, updated_at)
      VALUES (?, ?, 0, '凡人', 0, 0, 500, 0, 0, 100, ?, ?)
    `);

    stmt.run(id, userId, now, now);
    return this.getCultivation(userId)!;
  }

  // 更新用户修仙数据
  updateCultivation(userId: string, data: Partial<UserCultivation>, tx?: TransactionWrapper): UserCultivation | null {
    const fields: string[] = [];
    const values: any[] = [];

    if (data.realm_level !== undefined) {
      fields.push('realm_level = ?');
      values.push(data.realm_level);
    }
    if (data.realm_name !== undefined) {
      fields.push('realm_name = ?');
      values.push(data.realm_name);
    }
    if (data.total_qi !== undefined) {
      fields.push('total_qi = ?');
      values.push(data.total_qi);
    }
    if (data.current_qi !== undefined) {
      fields.push('current_qi = ?');
      values.push(data.current_qi);
    }
    if (data.breakthrough_count !== undefined) {
      fields.push('breakthrough_count = ?');
      values.push(data.breakthrough_count);
    }
    if (data.tribulation_count !== undefined) {
      fields.push('tribulation_count = ?');
      values.push(data.tribulation_count);
    }
    if (data.last_tribulation_date !== undefined) {
      fields.push('last_tribulation_date = ?');
      values.push(data.last_tribulation_date);
    }

    if (fields.length === 0) return this.getCultivation(userId, tx);

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(userId);

    if (tx) {
      tx.run(`UPDATE user_cultivation SET ${fields.join(', ')} WHERE user_id = ?`, values);
    } else {
      const stmt = db.prepare(`UPDATE user_cultivation SET ${fields.join(', ')} WHERE user_id = ?`);
      stmt.run(...values);
    }

    return this.getCultivation(userId, tx);
  }

  // 获取排行榜用户列表
  getLeaderboard(limit: number = 100, offset: number = 0): (User & UserCultivation)[] {
    const stmt = db.prepare(`
      SELECT u.*, uc.realm_level, uc.realm_name, uc.total_qi, uc.current_qi, uc.breakthrough_count
      FROM users u
      JOIN user_cultivation uc ON u.id = uc.user_id
      WHERE u.status = ?
      ORDER BY uc.realm_level DESC, uc.total_qi DESC
      LIMIT ? OFFSET ?
    `);
    return stmt.all(UserStatus.ACTIVE, limit, offset) as (User & UserCultivation)[];
  }

  // 获取用户灵石（保留兼容）
  getStones(userId: string, tx?: TransactionWrapper): number {
    if (tx) {
      const result = tx.get('SELECT stones FROM user_cultivation WHERE user_id = ?', [userId]) as { stones: number } | undefined;
      return result?.stones ?? 0;
    }
    const stmt = db.prepare('SELECT stones FROM user_cultivation WHERE user_id = ?');
    const result = stmt.get(userId) as { stones: number } | undefined;
    return result?.stones ?? 0;
  }

  // 获取用户货币余额
  getCurrency(userId: string): CurrencyBalance {
    const stmt = db.prepare('SELECT copper, silver, gold, stones FROM user_cultivation WHERE user_id = ?');
    const result = stmt.get(userId) as CurrencyBalance | undefined;
    return result ?? { copper: 0, silver: 0, gold: 0, stones: 0 };
  }

  // 添加铜钱
  addCopper(userId: string, amount: number, tx?: TransactionWrapper): number {
    const current = this.getCurrency(userId);
    const newAmount = current.copper + amount;
    if (tx) {
      tx.run('UPDATE user_cultivation SET copper = ?, updated_at = ? WHERE user_id = ?', [newAmount, new Date().toISOString(), userId]);
    } else {
      db.prepare('UPDATE user_cultivation SET copper = ?, updated_at = ? WHERE user_id = ?')
        .run(newAmount, new Date().toISOString(), userId);
    }
    return newAmount;
  }

  // 添加银两
  addSilver(userId: string, amount: number, tx?: TransactionWrapper): number {
    const current = this.getCurrency(userId);
    const newAmount = current.silver + amount;
    if (tx) {
      tx.run('UPDATE user_cultivation SET silver = ?, updated_at = ? WHERE user_id = ?', [newAmount, new Date().toISOString(), userId]);
    } else {
      db.prepare('UPDATE user_cultivation SET silver = ?, updated_at = ? WHERE user_id = ?')
        .run(newAmount, new Date().toISOString(), userId);
    }
    return newAmount;
  }

  // 添加金锭
  addGold(userId: string, amount: number, tx?: TransactionWrapper): number {
    const current = this.getCurrency(userId);
    const newAmount = current.gold + amount;
    if (tx) {
      tx.run('UPDATE user_cultivation SET gold = ?, updated_at = ? WHERE user_id = ?', [newAmount, new Date().toISOString(), userId]);
    } else {
      db.prepare('UPDATE user_cultivation SET gold = ?, updated_at = ? WHERE user_id = ?')
        .run(newAmount, new Date().toISOString(), userId);
    }
    return newAmount;
  }

  // 添加灵石（保留兼容）
  addStones(userId: string, amount: number, tx?: TransactionWrapper): number {
    const current = this.getStones(userId, tx);
    const newAmount = current + amount;
    if (tx) {
      tx.run('UPDATE user_cultivation SET stones = ?, updated_at = ? WHERE user_id = ?', [newAmount, new Date().toISOString(), userId]);
    } else {
      db.prepare('UPDATE user_cultivation SET stones = ?, updated_at = ? WHERE user_id = ?')
        .run(newAmount, new Date().toISOString(), userId);
    }
    return newAmount;
  }

  // 扣除铜钱（返回是否成功，原子操作）
  deductCopper(userId: string, amount: number): boolean {
    const result = db.prepare(
      'UPDATE user_cultivation SET copper = copper - ?, updated_at = ? WHERE user_id = ? AND copper >= ?'
    ).run(amount, new Date().toISOString(), userId, amount);
    return result.changes > 0;
  }

  // 扣除银两（返回是否成功，原子操作）
  deductSilver(userId: string, amount: number): boolean {
    const result = db.prepare(
      'UPDATE user_cultivation SET silver = silver - ?, updated_at = ? WHERE user_id = ? AND silver >= ?'
    ).run(amount, new Date().toISOString(), userId, amount);
    return result.changes > 0;
  }

  // 扣除金锭（返回是否成功，原子操作）
  deductGold(userId: string, amount: number): boolean {
    const result = db.prepare(
      'UPDATE user_cultivation SET gold = gold - ?, updated_at = ? WHERE user_id = ? AND gold >= ?'
    ).run(amount, new Date().toISOString(), userId, amount);
    return result.changes > 0;
  }

  // 按货币类型扣除（通用方法）
  deductCurrency(userId: string, amount: number, currency: 'copper' | 'silver' | 'gold'): boolean {
    switch (currency) {
      case 'copper': return this.deductCopper(userId, amount);
      case 'silver': return this.deductSilver(userId, amount);
      case 'gold': return this.deductGold(userId, amount);
    }
  }

  // 原子增加真气（避免竞态条件）
  addQi(userId: string, qiDelta: number): void {
    db.prepare(
      'UPDATE user_cultivation SET total_qi = total_qi + ?, current_qi = current_qi + ?, updated_at = ? WHERE user_id = ?'
    ).run(qiDelta, qiDelta, new Date().toISOString(), userId);
  }

  // 扣除灵石（保留兼容，原子操作）
  deductStones(userId: string, amount: number): boolean {
    const result = db.prepare(
      'UPDATE user_cultivation SET stones = stones - ?, updated_at = ? WHERE user_id = ? AND stones >= ?'
    ).run(amount, new Date().toISOString(), userId, amount);
    return result.changes > 0;
  }
}

export const userRepository = new UserRepository();
