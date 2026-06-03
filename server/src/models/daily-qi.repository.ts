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
  // 创建或更新每日记录
  upsert(userId: string, date: string, data: HealthData, qiEarned: number, qiBonus: number = 0, tx?: TransactionWrapper): DailyQiRecord {
    const existing = this.findByUserAndDate(userId, date, tx);
    const now = new Date().toISOString();

    if (existing) {
      // qi_earned/qi_bonus 取历史最大值，避免数据纠正时排行榜失真
      // 设置上限防止异常数据永久膨胀（100万真气/天为合理上限）
      const MAX_DAILY_QI = 1000000;
      const maxQiEarned = Math.min(Math.max(existing.qi_earned, qiEarned), MAX_DAILY_QI);
      const maxQiBonus = Math.min(Math.max(existing.qi_bonus, qiBonus), MAX_DAILY_QI);

      if (tx) {
        tx.run(`
          UPDATE daily_qi_records
          SET steps = ?, running_distance = ?, cycling_distance = ?, exercise_duration = ?,
              calories = ?, sleep_hours = ?, qi_earned = ?, qi_bonus = ?, updated_at = ?
          WHERE id = ?
        `, [
          Math.max(data.steps ?? 0, existing.steps ?? 0),
          Math.max(data.running_distance ?? 0, existing.running_distance ?? 0),
          Math.max(data.cycling_distance ?? 0, existing.cycling_distance ?? 0),
          Math.max(data.exercise_duration ?? 0, existing.exercise_duration ?? 0),
          Math.max(data.calories ?? 0, existing.calories ?? 0),
          Math.max(data.sleep_hours ?? 0, existing.sleep_hours ?? 0),
          maxQiEarned,
          maxQiBonus,
          now,
          existing.id
        ]);
      } else {
        const stmt = db.prepare(`
          UPDATE daily_qi_records
          SET steps = ?, running_distance = ?, cycling_distance = ?, exercise_duration = ?,
              calories = ?, sleep_hours = ?, qi_earned = ?, qi_bonus = ?, updated_at = ?
          WHERE id = ?
        `);

        stmt.run(
          Math.max(data.steps ?? 0, existing.steps ?? 0),
          Math.max(data.running_distance ?? 0, existing.running_distance ?? 0),
          Math.max(data.cycling_distance ?? 0, existing.cycling_distance ?? 0),
          Math.max(data.exercise_duration ?? 0, existing.exercise_duration ?? 0),
          Math.max(data.calories ?? 0, existing.calories ?? 0),
          Math.max(data.sleep_hours ?? 0, existing.sleep_hours ?? 0),
          maxQiEarned,
          maxQiBonus,
          now,
          existing.id
        );
      }

      return this.findByUserAndDate(userId, date, tx)!;
    } else {
      const id = uuidv4();

      if (tx) {
        tx.run(`
          INSERT INTO daily_qi_records
          (id, user_id, record_date, steps, running_distance, cycling_distance,
           exercise_duration, calories, sleep_hours, qi_earned, qi_bonus, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          id, userId, date,
          data.steps || 0,
          data.running_distance || 0,
          data.cycling_distance || 0,
          data.exercise_duration || 0,
          data.calories || 0,
          data.sleep_hours || 0,
          qiEarned, qiBonus,
          now, now
        ]);
      } else {
        const stmt = db.prepare(`
          INSERT INTO daily_qi_records
          (id, user_id, record_date, steps, running_distance, cycling_distance,
           exercise_duration, calories, sleep_hours, qi_earned, qi_bonus, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        stmt.run(
          id, userId, date,
          data.steps || 0,
          data.running_distance || 0,
          data.cycling_distance || 0,
          data.exercise_duration || 0,
          data.calories || 0,
          data.sleep_hours || 0,
          qiEarned, qiBonus,
          now, now
        );
      }

      return this.findByUserAndDate(userId, date, tx)!;
    }
  }

  // 根据用户和日期查找记录
  findByUserAndDate(userId: string, date: string, tx?: TransactionWrapper): DailyQiRecord | null {
    if (tx) {
      return tx.get('SELECT * FROM daily_qi_records WHERE user_id = ? AND record_date = ?', [userId, date]) as DailyQiRecord | null;
    }
    const stmt = db.prepare('SELECT * FROM daily_qi_records WHERE user_id = ? AND record_date = ?');
    return stmt.get(userId, date) as DailyQiRecord | null;
  }

  // 获取用户日期范围内的记录
  findByUserAndDateRange(userId: string, startDate: string, endDate: string): DailyQiRecord[] {
    const stmt = db.prepare(`
      SELECT * FROM daily_qi_records 
      WHERE user_id = ? AND record_date >= ? AND record_date <= ?
      ORDER BY record_date DESC
    `);
    return stmt.all(userId, startDate, endDate) as DailyQiRecord[];
  }

  // 获取用户最近 N 天的记录
  findRecentByUser(userId: string, days: number = 7): DailyQiRecord[] {
    const stmt = db.prepare(`
      SELECT * FROM daily_qi_records
      WHERE user_id = ?
      ORDER BY record_date DESC
      LIMIT ?
    `);
    return stmt.all(userId, days) as DailyQiRecord[];
  }

  // 获取用户历史记录（按天数）
  getHistory(userId: string, days: number = 7): DailyQiRecord[] {
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - days * 86400000).toISOString().split('T')[0];

    const stmt = db.prepare(`
      SELECT * FROM daily_qi_records
      WHERE user_id = ? AND record_date >= ? AND record_date <= ?
      ORDER BY record_date DESC
    `);
    return stmt.all(userId, startDate, endDate) as DailyQiRecord[];
  }

  // 获取日行榜
  getDailyLeaderboard(date: string, limit: number = 100): DailyQiRecord[] {
    const stmt = db.prepare(`
      SELECT d.*, u.username, u.nickname, uc.realm_level, uc.realm_name
      FROM daily_qi_records d
      JOIN users u ON d.user_id = u.id
      JOIN user_cultivation uc ON d.user_id = uc.user_id
      WHERE d.record_date = ? AND u.status = 1
      ORDER BY d.qi_earned DESC
      LIMIT ?
    `);
    return stmt.all(date, limit) as DailyQiRecord[];
  }

  // 获取周修榜
  getWeeklyLeaderboard(startDate: string, endDate: string, limit: number = 100): { user_id: string; total_qi: number; username: string; nickname: string; realm_level: number; realm_name: string }[] {
    const stmt = db.prepare(`
      SELECT 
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
      GROUP BY d.user_id
      ORDER BY total_qi DESC
      LIMIT ?
    `);
    return stmt.all(startDate, endDate, limit) as any[];
  }

  // 获取月道榜
  getMonthlyLeaderboard(year: number, month: number, limit: number = 100): { user_id: string; total_qi: number; username: string; nickname: string; realm_level: number; realm_name: string }[] {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    return this.getWeeklyLeaderboard(startDate, endDate, limit);
  }

  // 获取用户统计数据
  getUserStats(userId: string, days: number = 30): {
    totalSteps: number;
    totalRunning: number;
    totalCycling: number;
    totalExercise: number;
    totalCalories: number;
    totalQi: number;
    avgQi: number;
    activeDays: number;
  } {
    const stmt = db.prepare(`
      SELECT
        SUM(steps) as total_steps,
        SUM(running_distance) as total_running,
        SUM(cycling_distance) as total_cycling,
        SUM(exercise_duration) as total_exercise,
        SUM(calories) as total_calories,
        SUM(qi_earned) as total_qi,
        COUNT(*) as active_days
      FROM daily_qi_records
      WHERE user_id = ? AND record_date >= ?
    `);

    const startDate = new Date(Date.now() - days * 86400000).toISOString().split('T')[0];
    const result = stmt.get(userId, startDate) as any;

    return {
      totalSteps: result.total_steps || 0,
      totalRunning: result.total_running || 0,
      totalCycling: result.total_cycling || 0,
      totalExercise: result.total_exercise || 0,
      totalCalories: result.total_calories || 0,
      totalQi: result.total_qi || 0,
      avgQi: result.active_days > 0 ? Math.round((result.total_qi || 0) / result.active_days) : 0,
      activeDays: result.active_days || 0,
    };
  }
}

export const dailyQiRepository = new DailyQiRepository();
