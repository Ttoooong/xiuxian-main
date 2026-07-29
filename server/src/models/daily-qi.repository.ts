import db, { TransactionWrapper } from './database';
import { v4 as uuidv4 } from 'uuid';

export interface DailyQiRecord {
  id: string;
  user_id: string;
  record_date: string;
  steps: number;
  running_distance: number;
  cycling_distance: number;
  exercise_duration: number;
  calories: number;
  sleep_hours: number;
  qi_earned: number;
  qi_bonus: number;
  created_at: string;
  updated_at: string;
}

export interface HealthData {
  steps?: number;
  running_distance?: number;
  cycling_distance?: number;
  exercise_duration?: number;
  calories?: number;
  sleep_hours?: number;
}

export class DailyQiRepository {
  async upsert(userId: string, date: string, data: HealthData, qiEarned: number, qiBonus: number = 0, tx?: TransactionWrapper): Promise<DailyQiRecord> {
    const existing = await this.findByUserAndDate(userId, date, tx);
    const now = new Date().toISOString();

    if (existing) {
      const MAX_DAILY_QI = 1000000;
      const maxQiEarned = Math.min(Math.max(existing.qi_earned, qiEarned), MAX_DAILY_QI);
      const maxQiBonus = Math.min(Math.max(existing.qi_bonus, qiBonus), MAX_DAILY_QI);

      const updateSql = `UPDATE daily_qi_records
          SET steps = ?, running_distance = ?, cycling_distance = ?, exercise_duration = ?,
              calories = ?, sleep_hours = ?, qi_earned = ?, qi_bonus = ?, updated_at = ?
          WHERE id = ?`;
      const params = [
        Math.max(data.steps ?? 0, existing.steps ?? 0),
        Math.max(data.running_distance ?? 0, existing.running_distance ?? 0),
        Math.max(data.cycling_distance ?? 0, existing.cycling_distance ?? 0),
        Math.max(data.exercise_duration ?? 0, existing.exercise_duration ?? 0),
        Math.max(data.calories ?? 0, existing.calories ?? 0),
        Math.max(data.sleep_hours ?? 0, existing.sleep_hours ?? 0),
        maxQiEarned,
        maxQiBonus,
        now,
        existing.id,
      ];
      if (tx) {
        await tx.run(updateSql, params);
      } else {
        await db.run(updateSql, params);
      }
      return (await this.findByUserAndDate(userId, date, tx))!;
    } else {
      const id = uuidv4();
      const insertSql = `INSERT INTO daily_qi_records
          (id, user_id, record_date, steps, running_distance, cycling_distance,
           exercise_duration, calories, sleep_hours, qi_earned, qi_bonus, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
      const params = [
        id, userId, date,
        data.steps || 0,
        data.running_distance || 0,
        data.cycling_distance || 0,
        data.exercise_duration || 0,
        data.calories || 0,
        data.sleep_hours || 0,
        qiEarned, qiBonus,
        now, now,
      ];
      if (tx) {
        await tx.run(insertSql, params);
      } else {
        await db.run(insertSql, params);
      }
      return (await this.findByUserAndDate(userId, date, tx))!;
    }
  }

  async findByUserAndDate(userId: string, date: string, tx?: TransactionWrapper): Promise<DailyQiRecord | null> {
    if (tx) {
      return await tx.get('SELECT * FROM daily_qi_records WHERE user_id = ? AND record_date = ?', [userId, date]) as DailyQiRecord | null;
    }
    return await db.get('SELECT * FROM daily_qi_records WHERE user_id = ? AND record_date = ?', [userId, date]) as DailyQiRecord | null;
  }

  async findByUserAndDateRange(userId: string, startDate: string, endDate: string): Promise<DailyQiRecord[]> {
    return await db.all(
      `SELECT * FROM daily_qi_records
       WHERE user_id = ? AND record_date >= ? AND record_date <= ?
       ORDER BY record_date DESC`,
      [userId, startDate, endDate]
    ) as DailyQiRecord[];
  }

  async findRecentByUser(userId: string, days: number = 7): Promise<DailyQiRecord[]> {
    return await db.all(
      `SELECT * FROM daily_qi_records WHERE user_id = ? ORDER BY record_date DESC LIMIT ?`,
      [userId, days]
    ) as DailyQiRecord[];
  }

  async getHistory(userId: string, days: number = 7): Promise<DailyQiRecord[]> {
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - days * 86400000).toISOString().split('T')[0];
    return await db.all(
      `SELECT * FROM daily_qi_records
       WHERE user_id = ? AND record_date >= ? AND record_date <= ?
       ORDER BY record_date DESC`,
      [userId, startDate, endDate]
    ) as DailyQiRecord[];
  }

  async getDailyLeaderboard(date: string, limit: number = 100): Promise<DailyQiRecord[]> {
    return await db.all(
      `SELECT d.*, u.username, u.nickname, uc.realm_level, uc.realm_name
       FROM daily_qi_records d
       JOIN users u ON d.user_id = u.id
       JOIN user_cultivation uc ON d.user_id = uc.user_id
       WHERE d.record_date = ? AND u.status = 1
       ORDER BY d.qi_earned DESC
       LIMIT ?`,
      [date, limit]
    ) as DailyQiRecord[];
  }

  async getWeeklyLeaderboard(startDate: string, endDate: string, limit: number = 100): Promise<any[]> {
    return await db.all(
      `SELECT
        d.user_id,
        u.username,
        u.nickname,
        uc.realm_level,
        uc.realm_name,
        SUM(d.qi_earned) as total_qi
       FROM daily_qi_records d
       JOIN users u ON d.user_id = u.id
       JOIN user_cultivation uc ON d.user_id = uc.user_id
       WHERE d.record_date >= ? AND d.record_date <= ? AND u.status = 1
       GROUP BY d.user_id, u.username, u.nickname, uc.realm_level, uc.realm_name
       ORDER BY total_qi DESC
       LIMIT ?`,
      [startDate, endDate, limit]
    );
  }

  async getMonthlyLeaderboard(year: number, month: number, limit: number = 100): Promise<any[]> {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return await this.getWeeklyLeaderboard(startDate, endDate, limit);
  }

  async getUserStats(userId: string, days: number = 30): Promise<{
    totalSteps: number;
    totalRunning: number;
    totalCycling: number;
    totalExercise: number;
    totalCalories: number;
    totalQi: number;
    avgQi: number;
    activeDays: number;
  }> {
    const startDate = new Date(Date.now() - days * 86400000).toISOString().split('T')[0];
    const result = await db.get(
      `SELECT
        COALESCE(SUM(steps), 0) as total_steps,
        COALESCE(SUM(running_distance), 0) as total_running,
        COALESCE(SUM(cycling_distance), 0) as total_cycling,
        COALESCE(SUM(exercise_duration), 0) as total_exercise,
        COALESCE(SUM(calories), 0) as total_calories,
        COALESCE(SUM(qi_earned), 0) as total_qi,
        COUNT(*) as active_days
       FROM daily_qi_records
       WHERE user_id = ? AND record_date >= ?`,
      [userId, startDate]
    ) as any;

    return {
      totalSteps: parseInt(result.total_steps, 10) || 0,
      totalRunning: parseFloat(result.total_running) || 0,
      totalCycling: parseFloat(result.total_cycling) || 0,
      totalExercise: parseInt(result.total_exercise, 10) || 0,
      totalCalories: parseInt(result.total_calories, 10) || 0,
      totalQi: parseInt(result.total_qi, 10) || 0,
      avgQi: result.active_days > 0 ? Math.round((parseInt(result.total_qi, 10) || 0) / result.active_days) : 0,
      activeDays: parseInt(result.active_days, 10) || 0,
    };
  }
}

export const dailyQiRepository = new DailyQiRepository();
