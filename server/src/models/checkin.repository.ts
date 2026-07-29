import db, { TransactionWrapper } from './database';
import { v4 as uuidv4 } from 'uuid';

export interface CheckinRecord {
  id: string;
  user_id: string;
  checkin_date: string;
  copper_bonus: number;
  streak_days: number;
  created_at: string;
}

export class CheckinRepository {
  async findByUserAndDate(userId: string, date: string, tx?: TransactionWrapper): Promise<CheckinRecord | null> {
    if (tx) {
      return await tx.get('SELECT * FROM checkin_records WHERE user_id = ? AND checkin_date = ?', [userId, date]) as CheckinRecord | null;
    }
    return await db.get('SELECT * FROM checkin_records WHERE user_id = ? AND checkin_date = ?', [userId, date]) as CheckinRecord | null;
  }

  async findLastCheckin(userId: string, tx?: TransactionWrapper): Promise<CheckinRecord | null> {
    const sql = `SELECT * FROM checkin_records WHERE user_id = ? ORDER BY checkin_date DESC LIMIT 1`;
    if (tx) {
      return await tx.get(sql, [userId]) as CheckinRecord | null;
    }
    return await db.get(sql, [userId]) as CheckinRecord | null;
  }

  async findByUser(userId: string, limit: number = 30, tx?: TransactionWrapper): Promise<CheckinRecord[]> {
    const sql = `SELECT * FROM checkin_records WHERE user_id = ? ORDER BY checkin_date DESC LIMIT ?`;
    if (tx) {
      return await tx.all(sql, [userId, limit]) as CheckinRecord[];
    }
    return await db.all(sql, [userId, limit]) as CheckinRecord[];
  }

  async create(userId: string, date: string, copperBonus: number, streakDays: number, tx?: TransactionWrapper): Promise<CheckinRecord> {
    const id = uuidv4();
    const now = new Date().toISOString();
    const sql = `INSERT INTO checkin_records (id, user_id, checkin_date, copper_bonus, streak_days, created_at)
                 VALUES (?, ?, ?, ?, ?, ?)`;
    if (tx) {
      await tx.run(sql, [id, userId, date, copperBonus, streakDays, now]);
    } else {
      await db.run(sql, [id, userId, date, copperBonus, streakDays, now]);
    }
    return (await this.findByUserAndDate(userId, date, tx))!;
  }

  async getStreak(userId: string, tx?: TransactionWrapper): Promise<number> {
    const lastCheckin = await this.findLastCheckin(userId, tx);
    if (!lastCheckin) return 0;

    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    if (lastCheckin.checkin_date !== today && lastCheckin.checkin_date !== yesterday) {
      return 0;
    }

    return lastCheckin.streak_days;
  }
}

export const checkinRepository = new CheckinRepository();
