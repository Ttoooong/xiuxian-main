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
  logMeditation(
    userId: string,
    durationMinutes: number,
    qiEarned: number,
    tx?: TransactionWrapper
  ): MeditationRecord {
    const id = uuidv4();
    const sessionDate = new Date().toISOString().split('T')[0];
    const now = new Date().toISOString();

    if (tx) {
      tx.run(`
        INSERT INTO meditation_records (id, user_id, duration_minutes, qi_earned, session_date, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [id, userId, durationMinutes, qiEarned, sessionDate, now]);
    } else {
      db.prepare(`
        INSERT INTO meditation_records (id, user_id, duration_minutes, qi_earned, session_date, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(id, userId, durationMinutes, qiEarned, sessionDate, now);
    }

    return this.findById(id, tx)!;
  }

  findById(id: string, tx?: TransactionWrapper): MeditationRecord | null {
    if (tx) {
      return tx.get('SELECT * FROM meditation_records WHERE id = ?', [id]) as MeditationRecord | null;
    }
    const stmt = db.prepare('SELECT * FROM meditation_records WHERE id = ?');
    return stmt.get(id) as MeditationRecord | null;
  }

  findByUserAndDate(userId: string, date: string, tx?: TransactionWrapper): MeditationRecord[] {
    if (tx) {
      return tx.all(`
        SELECT * FROM meditation_records
        WHERE user_id = ? AND session_date = ?
        ORDER BY created_at DESC
      `, [userId, date]) as MeditationRecord[];
    }
    const stmt = db.prepare(`
      SELECT * FROM meditation_records
      WHERE user_id = ? AND session_date = ?
      ORDER BY created_at DESC
    `);
    return stmt.all(userId, date) as MeditationRecord[];
  }

  getUserMeditationHistory(userId: string, limit: number = 30, tx?: TransactionWrapper): MeditationRecord[] {
    if (tx) {
      return tx.all(`
        SELECT * FROM meditation_records
        WHERE user_id = ?
        ORDER BY session_date DESC, created_at DESC
        LIMIT ?
      `, [userId, limit]) as MeditationRecord[];
    }
    const stmt = db.prepare(`
      SELECT * FROM meditation_records
      WHERE user_id = ?
      ORDER BY session_date DESC, created_at DESC
      LIMIT ?
    `);
    return stmt.all(userId, limit) as MeditationRecord[];
  }

  getTodayMeditation(userId: string, tx?: TransactionWrapper): MeditationRecord[] {
    const today = new Date().toISOString().split('T')[0];
    return this.findByUserAndDate(userId, today, tx);
  }

  getTotalMinutesToday(userId: string, tx?: TransactionWrapper): number {
    const records = this.getTodayMeditation(userId, tx);
    return records.reduce((sum, r) => sum + r.duration_minutes, 0);
  }

  getTotalQiFromMeditation(userId: string, date: string): number {
    const stmt = db.prepare(`
      SELECT COALESCE(SUM(qi_earned), 0) as total
      FROM meditation_records
      WHERE user_id = ? AND session_date = ?
    `);
    const result = stmt.get(userId, date) as { total: number };
    return result.total;
  }
}

export const meditationRepository = new MeditationRepository();
