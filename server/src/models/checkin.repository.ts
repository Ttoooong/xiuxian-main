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
  findByUserAndDate(userId: string, date: string, tx?: TransactionWrapper): CheckinRecord | null {
    if (tx) {
      return tx.get('SELECT * FROM checkin_records WHERE user_id = ? AND checkin_date = ?', [userId, date]) as CheckinRecord | null;
    }
    const stmt = db.prepare('SELECT * FROM checkin_records WHERE user_id = ? AND checkin_date = ?');
    return stmt.get(userId, date) as CheckinRecord | null;
  }

  findLastCheckin(userId: string, tx?: TransactionWrapper): CheckinRecord | null {
    if (tx) {
      return tx.get(`
        SELECT * FROM checkin_records
        WHERE user_id = ?
        ORDER BY checkin_date DESC
        LIMIT 1
      `, [userId]) as CheckinRecord | null;
    }
    const stmt = db.prepare(`
      SELECT * FROM checkin_records
      WHERE user_id = ?
      ORDER BY checkin_date DESC
      LIMIT 1
    `);
    return stmt.get(userId) as CheckinRecord | null;
  }

  findByUser(userId: string, limit: number = 30, tx?: TransactionWrapper): CheckinRecord[] {
    if (tx) {
      return tx.all(`
        SELECT * FROM checkin_records
        WHERE user_id = ?
        ORDER BY checkin_date DESC
        LIMIT ?
      `, [userId, limit]) as CheckinRecord[];
    }
    const stmt = db.prepare(`
      SELECT * FROM checkin_records
      WHERE user_id = ?
      ORDER BY checkin_date DESC
      LIMIT ?
    `);
    return stmt.all(userId, limit) as CheckinRecord[];
  }

  create(userId: string, date: string, copperBonus: number, streakDays: number, tx?: TransactionWrapper): CheckinRecord {
    const id = uuidv4();
    const now = new Date().toISOString();

    if (tx) {
      tx.run(`
        INSERT INTO checkin_records (id, user_id, checkin_date, copper_bonus, streak_days, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [id, userId, date, copperBonus, streakDays, now]);
    } else {
      const stmt = db.prepare(`
        INSERT INTO checkin_records (id, user_id, checkin_date, copper_bonus, streak_days, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      stmt.run(id, userId, date, copperBonus, streakDays, now);
    }

    return this.findByUserAndDate(userId, date, tx)!;
  }

  getStreak(userId: string, tx?: TransactionWrapper): number {
    const lastCheckin = this.findLastCheckin(userId, tx);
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
