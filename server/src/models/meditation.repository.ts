import db, { TransactionWrapper } from './database';
import { v4 as uuidv4 } from 'uuid';

export interface MeditationRecord {
  id: string;
  user_id: string;
  duration_minutes: number;
  qi_earned: number;
  session_date: string;
  created_at: string;
}

export class MeditationRepository {
  async logMeditation(
    userId: string,
    durationMinutes: number,
    qiEarned: number,
    tx?: TransactionWrapper
  ): Promise<MeditationRecord> {
    const id = uuidv4();
    const sessionDate = new Date().toISOString().split('T')[0];
    const now = new Date().toISOString();
    const sql = `INSERT INTO meditation_records (id, user_id, duration_minutes, qi_earned, session_date, created_at)
                 VALUES (?, ?, ?, ?, ?, ?)`;
    const params = [id, userId, durationMinutes, qiEarned, sessionDate, now];
    if (tx) {
      await tx.run(sql, params);
    } else {
      await db.run(sql, params);
    }
    return (await this.findById(id, tx))!;
  }

  async findById(id: string, tx?: TransactionWrapper): Promise<MeditationRecord | null> {
    if (tx) {
      return await tx.get('SELECT * FROM meditation_records WHERE id = ?', [id]) as MeditationRecord | null;
    }
    return await db.get('SELECT * FROM meditation_records WHERE id = ?', [id]) as MeditationRecord | null;
  }

  async findByUserAndDate(userId: string, date: string, tx?: TransactionWrapper): Promise<MeditationRecord[]> {
    const sql = `SELECT * FROM meditation_records WHERE user_id = ? AND session_date = ? ORDER BY created_at DESC`;
    if (tx) {
      return await tx.all(sql, [userId, date]) as MeditationRecord[];
    }
    return await db.all(sql, [userId, date]) as MeditationRecord[];
  }

  async getUserMeditationHistory(userId: string, limit: number = 30, tx?: TransactionWrapper): Promise<MeditationRecord[]> {
    const sql = `SELECT * FROM meditation_records WHERE user_id = ? ORDER BY session_date DESC, created_at DESC LIMIT ?`;
    if (tx) {
      return await tx.all(sql, [userId, limit]) as MeditationRecord[];
    }
    return await db.all(sql, [userId, limit]) as MeditationRecord[];
  }

  async getTodayMeditation(userId: string, tx?: TransactionWrapper): Promise<MeditationRecord[]> {
    const today = new Date().toISOString().split('T')[0];
    return await this.findByUserAndDate(userId, today, tx);
  }

  async getTotalMinutesToday(userId: string, tx?: TransactionWrapper): Promise<number> {
    const records = await this.getTodayMeditation(userId, tx);
    return records.reduce((sum, r) => sum + r.duration_minutes, 0);
  }

  async getTotalQiFromMeditation(userId: string, date: string): Promise<number> {
    const result = await db.get(
      `SELECT COALESCE(SUM(qi_earned), 0) as total
       FROM meditation_records
       WHERE user_id = ? AND session_date = ?`,
      [userId, date]
    ) as { total: string };
    return parseInt(result.total, 10) || 0;
  }
}

export const meditationRepository = new MeditationRepository();
