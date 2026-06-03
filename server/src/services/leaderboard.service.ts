import db from '../models/database';
import { userRepository } from '../models/user.repository';
import { dailyQiRepository } from '../models/daily-qi.repository';
import { LeaderboardType } from '../types';
import { ValidationError } from '../utils/errors';

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  username: string;
  nickname: string;
  avatar: string | null;
  realm_level: number;
  realm_name: string;
  score: number;
  extra_data?: any;
}

export interface LeaderboardResult {
  type: string;
  date_range?: { start: string; end: string };
  entries: LeaderboardEntry[];
  total: number;
  user_rank?: number;
  cached?: boolean;
  cache_time?: number;
}

interface CacheEntry {
  data: LeaderboardResult;
  expireAt: number;
}

export class LeaderboardService {
  private cache: Map<string, CacheEntry> = new Map();
  private readonly DEFAULT_TTL = 60 * 1000;
  private readonly DAILY_TTL = 5 * 60 * 1000;
  private readonly WEEKLY_TTL = 30 * 60 * 1000;
  private readonly MONTHLY_TTL = 60 * 60 * 1000;
  private readonly MAX_CACHE_SIZE = 100;
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.cleanupInterval = setInterval(() => this.cleanExpiredCache(), 60000);
  }

  // 清理资源，停止定时器
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.cache.clear();
  }

  private cleanExpiredCache(): void {
    const now = Date.now();
    let removed = 0;
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expireAt <= now) {
        this.cache.delete(key);
        removed++;
      }
    }
    
    if (this.cache.size > this.MAX_CACHE_SIZE) {
      // 保留最晚过期的条目，删除最早过期的
      const entries = Array.from(this.cache.entries())
        .sort((a, b) => b[1].expireAt - a[1].expireAt)
        .slice(this.MAX_CACHE_SIZE);

      for (const [key] of entries) {
        this.cache.delete(key);
        removed++;
      }
    }

    if (removed > 0) {
      console.log(`[Leaderboard] Cleaned ${removed} expired cache entries, ${this.cache.size} remaining`);
    }
  }

  private getCacheKey(type: string, options: any): string {
    return `${type}:${JSON.stringify(options)}`;
  }

  private getCacheTTL(type: LeaderboardType): number {
    switch (type) {
      case LeaderboardType.DAILY:
        return this.DAILY_TTL;
      case LeaderboardType.WEEKLY:
        return this.WEEKLY_TTL;
      case LeaderboardType.MONTHLY:
        return this.MONTHLY_TTL;
      default:
        return this.DEFAULT_TTL;
    }
  }

  private getFromCache(key: string): LeaderboardResult | null {
    const entry = this.cache.get(key);
    if (entry && Date.now() < entry.expireAt) {
      return { ...entry.data, cached: true, cache_time: entry.expireAt - Date.now() };
    }
    if (entry) {
      this.cache.delete(key);
    }
    return null;
  }

  private setCache(key: string, data: LeaderboardResult, ttl: number): void {
    this.cache.set(key, {
      data,
      expireAt: Date.now() + ttl,
    });
  }

  clearCache(): void {
    this.cache.clear();
  }

  invalidateCache(type?: LeaderboardType): void {
    if (!type) {
      this.clearCache();
      return;
    }

    const keysToDelete: string[] = [];
    for (const key of this.cache.keys()) {
      if (key.startsWith(type)) {
        keysToDelete.push(key);
      }
    }
    keysToDelete.forEach(key => this.cache.delete(key));
  }
  // 获取仙榜（综合排行榜）
  getXianLeaderboard(limit: number = 100, offset: number = 0): LeaderboardResult {
    const cacheKey = this.getCacheKey(LeaderboardType.XIAN, { limit, offset });
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const stmt = db.prepare(`
      SELECT
        u.id as user_id,
        u.username,
        u.nickname,
        u.avatar,
        uc.realm_level,
        uc.realm_name,
        uc.total_qi as score
      FROM users u
      JOIN user_cultivation uc ON u.id = uc.user_id
      WHERE u.status = 1
      ORDER BY uc.realm_level DESC, uc.total_qi DESC
      LIMIT ? OFFSET ?
    `);

    const countStmt = db.prepare(`
      SELECT COUNT(*) as total FROM users WHERE status = 1
    `);

    const entries = stmt.all(limit, offset) as Omit<LeaderboardEntry, 'rank'>[];
    const total = (countStmt.get() as { total: number }).total;

    const result: LeaderboardResult = {
      type: LeaderboardType.XIAN,
      entries: entries.map((entry, index) => ({
        ...entry,
        rank: offset + index + 1,
      })),
      total,
    };

    this.setCache(cacheKey, result, this.getCacheTTL(LeaderboardType.XIAN));
    return result;
  }

  // 获取日行榜
  getDailyLeaderboard(date?: string, limit: number = 100, offset: number = 0): LeaderboardResult {
    const targetDate = date || new Date().toISOString().split('T')[0];
    const cacheKey = this.getCacheKey(LeaderboardType.DAILY, { date: targetDate, limit, offset });
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const stmt = db.prepare(`
      SELECT
        u.id as user_id,
        u.username,
        u.nickname,
        u.avatar,
        uc.realm_level,
        uc.realm_name,
        d.qi_earned as score
      FROM daily_qi_records d
      JOIN users u ON d.user_id = u.id
      JOIN user_cultivation uc ON d.user_id = uc.user_id
      WHERE d.record_date = ? AND u.status = 1
      ORDER BY d.qi_earned DESC
      LIMIT ? OFFSET ?
    `);

    const countStmt = db.prepare(`
      SELECT COUNT(*) as total
      FROM daily_qi_records d
      JOIN users u ON d.user_id = u.id
      WHERE d.record_date = ? AND u.status = 1
    `);

    const entries = stmt.all(targetDate, limit, offset) as Omit<LeaderboardEntry, 'rank'>[];
    const total = (countStmt.get(targetDate) as { total: number }).total;

    const result: LeaderboardResult = {
      type: LeaderboardType.DAILY,
      date_range: { start: targetDate, end: targetDate },
      entries: entries.map((entry, index) => ({
        ...entry,
        rank: offset + index + 1,
      })),
      total,
    };

    this.setCache(cacheKey, result, this.getCacheTTL(LeaderboardType.DAILY));
    return result;
  }

  // 获取周修榜
  getWeeklyLeaderboard(startDate?: string, limit: number = 100, offset: number = 0): LeaderboardResult {
    const today = new Date();
    const weekStart = startDate || this.getWeekStart(today);
    const weekEnd = this.getWeekEnd(new Date(weekStart));

    const cacheKey = this.getCacheKey(LeaderboardType.WEEKLY, { startDate: weekStart, limit, offset });
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const stmt = db.prepare(`
      SELECT
        u.id as user_id,
        u.username,
        u.nickname,
        u.avatar,
        uc.realm_level,
        uc.realm_name,
        SUM(d.qi_earned) as score
      FROM daily_qi_records d
      JOIN users u ON d.user_id = u.id
      JOIN user_cultivation uc ON d.user_id = uc.user_id
      WHERE d.record_date >= ? AND d.record_date <= ? AND u.status = 1
      GROUP BY d.user_id
      ORDER BY score DESC
      LIMIT ? OFFSET ?
    `);

    const countStmt = db.prepare(`
      SELECT COUNT(DISTINCT d.user_id) as total
      FROM daily_qi_records d
      JOIN users u ON d.user_id = u.id
      WHERE d.record_date >= ? AND d.record_date <= ? AND u.status = 1
    `);

    const entries = stmt.all(weekStart, weekEnd, limit, offset) as Omit<LeaderboardEntry, 'rank'>[];
    const total = (countStmt.get(weekStart, weekEnd) as { total: number }).total;

    const result: LeaderboardResult = {
      type: LeaderboardType.WEEKLY,
      date_range: { start: weekStart, end: weekEnd },
      entries: entries.map((entry, index) => ({
        ...entry,
        rank: offset + index + 1,
      })),
      total,
    };

    this.setCache(cacheKey, result, this.getCacheTTL(LeaderboardType.WEEKLY));
    return result;
  }

  // 获取月道榜
  getMonthlyLeaderboard(year?: number, month?: number, limit: number = 100, offset: number = 0): LeaderboardResult {
    const today = new Date();
    const targetYear = year || today.getUTCFullYear();
    const targetMonth = month || (today.getUTCMonth() + 1);

    const startDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-01`;
    const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
    const endDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    const cacheKey = this.getCacheKey(LeaderboardType.MONTHLY, { year: targetYear, month: targetMonth, limit, offset });
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const stmt = db.prepare(`
      SELECT
        u.id as user_id,
        u.username,
        u.nickname,
        u.avatar,
        uc.realm_level,
        uc.realm_name,
        SUM(d.qi_earned) as score
      FROM daily_qi_records d
      JOIN users u ON d.user_id = u.id
      JOIN user_cultivation uc ON d.user_id = uc.user_id
      WHERE d.record_date >= ? AND d.record_date <= ? AND u.status = 1
      GROUP BY d.user_id
      ORDER BY score DESC
      LIMIT ? OFFSET ?
    `);

    const countStmt = db.prepare(`
      SELECT COUNT(DISTINCT d.user_id) as total
      FROM daily_qi_records d
      JOIN users u ON d.user_id = u.id
      WHERE d.record_date >= ? AND d.record_date <= ? AND u.status = 1
    `);

    const entries = stmt.all(startDate, endDate, limit, offset) as Omit<LeaderboardEntry, 'rank'>[];
    const total = (countStmt.get(startDate, endDate) as { total: number }).total;

    const result: LeaderboardResult = {
      type: LeaderboardType.MONTHLY,
      date_range: { start: startDate, end: endDate },
      entries: entries.map((entry, index) => ({
        ...entry,
        rank: offset + index + 1,
      })),
      total,
    };

    this.setCache(cacheKey, result, this.getCacheTTL(LeaderboardType.MONTHLY));
    return result;
  }

  // 获取用户排名
  getUserRank(userId: string, type: LeaderboardType): number {
    switch (type) {
      case LeaderboardType.XIAN: {
        const cultivation = userRepository.getCultivation(userId);
        if (!cultivation) return -1;

        const stmt = db.prepare(`
          SELECT COUNT(*) + 1 as rank
          FROM user_cultivation uc
          JOIN users u ON uc.user_id = u.id
          WHERE u.status = 1 AND (
            uc.realm_level > ? OR 
            (uc.realm_level = ? AND uc.total_qi > ?)
          )
        `);

        const result = stmt.get(cultivation.realm_level, cultivation.realm_level, cultivation.total_qi) as { rank: number };
        return result.rank;
      }

      case LeaderboardType.DAILY: {
        const today = new Date().toISOString().split('T')[0];
        const record = dailyQiRepository.findByUserAndDate(userId, today);
        if (!record) return -1;

        const stmt = db.prepare(`
          SELECT COUNT(*) + 1 as rank
          FROM daily_qi_records d
          JOIN users u ON d.user_id = u.id
          WHERE d.record_date = ? AND u.status = 1 AND d.qi_earned > ?
        `);

        const result = stmt.get(today, record.qi_earned) as { rank: number };
        return result.rank;
      }

      case LeaderboardType.WEEKLY: {
        const now = new Date();
        const weekStart = this.getWeekStart(now);
        const weekEnd = this.getWeekEnd(new Date(weekStart));

        const userWeekly = db.prepare(`
          SELECT SUM(qi_earned) as total_qi FROM daily_qi_records
          WHERE user_id = ? AND record_date >= ? AND record_date <= ?
        `).get(userId, weekStart, weekEnd) as { total_qi: number | null };
        if (!userWeekly?.total_qi) return -1;

        const stmt = db.prepare(`
          SELECT COUNT(*) + 1 as rank
          FROM (
            SELECT d.user_id, SUM(d.qi_earned) as total_qi
            FROM daily_qi_records d
            JOIN users u ON d.user_id = u.id
            WHERE d.record_date >= ? AND d.record_date <= ? AND u.status = 1
            GROUP BY d.user_id
            HAVING total_qi > ?
          )
        `);

        const result = stmt.get(weekStart, weekEnd, userWeekly.total_qi) as { rank: number };
        return result.rank;
      }

      case LeaderboardType.MONTHLY: {
        const now = new Date();
        const year = now.getUTCFullYear();
        const month = now.getUTCMonth() + 1;
        const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
        const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
        const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

        const userMonthly = db.prepare(`
          SELECT SUM(qi_earned) as total_qi FROM daily_qi_records
          WHERE user_id = ? AND record_date >= ? AND record_date <= ?
        `).get(userId, startDate, endDate) as { total_qi: number | null };
        if (!userMonthly?.total_qi) return -1;

        const stmt = db.prepare(`
          SELECT COUNT(*) + 1 as rank
          FROM (
            SELECT d.user_id, SUM(d.qi_earned) as total_qi
            FROM daily_qi_records d
            JOIN users u ON d.user_id = u.id
            WHERE d.record_date >= ? AND d.record_date <= ? AND u.status = 1
            GROUP BY d.user_id
            HAVING total_qi > ?
          )
        `);

        const result = stmt.get(startDate, endDate, userMonthly.total_qi) as { rank: number };
        return result.rank;
      }

      default:
        return -1;
    }
  }

  // 获取排行榜（统一入口）
  getLeaderboard(
    type: LeaderboardType, 
    options: {
      date?: string;
      startDate?: string;
      year?: number;
      month?: number;
      limit?: number;
      offset?: number;
    } = {}
  ): LeaderboardResult {
    const limit = options.limit || 100;
    const offset = options.offset || 0;

    switch (type) {
      case LeaderboardType.XIAN:
        return this.getXianLeaderboard(limit, offset);
      case LeaderboardType.DAILY:
        return this.getDailyLeaderboard(options.date, limit, offset);
      case LeaderboardType.WEEKLY:
        return this.getWeeklyLeaderboard(options.startDate, limit, offset);
      case LeaderboardType.MONTHLY:
        return this.getMonthlyLeaderboard(options.year, options.month, limit, offset);
      default:
        throw new ValidationError(`Unknown leaderboard type: ${type}`);
    }
  }

  // 获取本周开始日期
  private getWeekStart(date: Date): string {
    const d = new Date(date);
    const day = d.getUTCDay();
    const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1); // 周一为本周开始
    d.setUTCDate(diff);
    return d.toISOString().split('T')[0];
  }

  // 获取本周结束日期
  private getWeekEnd(weekStart: Date): string {
    const d = new Date(weekStart);
    d.setUTCDate(d.getUTCDate() + 6);
    return d.toISOString().split('T')[0];
  }

  // 获取步数排行榜
  getStepsLeaderboard(date?: string, limit: number = 100, offset: number = 0): LeaderboardResult {
    const targetDate = date || new Date().toISOString().split('T')[0];

    const stmt = db.prepare(`
      SELECT
        u.id as user_id,
        u.username,
        u.nickname,
        u.avatar,
        uc.realm_level,
        uc.realm_name,
        d.steps as score
      FROM daily_qi_records d
      JOIN users u ON d.user_id = u.id
      JOIN user_cultivation uc ON d.user_id = uc.user_id
      WHERE d.record_date = ? AND u.status = 1
      ORDER BY d.steps DESC
      LIMIT ? OFFSET ?
    `);

    const countStmt = db.prepare(`
      SELECT COUNT(*) as total
      FROM daily_qi_records d
      JOIN users u ON d.user_id = u.id
      WHERE d.record_date = ? AND u.status = 1
    `);

    const entries = stmt.all(targetDate, limit, offset) as Omit<LeaderboardEntry, 'rank'>[];
    const total = (countStmt.get(targetDate) as { total: number }).total;

    return {
      type: 'steps',
      date_range: { start: targetDate, end: targetDate },
      entries: entries.map((entry, index) => ({
        ...entry,
        rank: offset + index + 1,
      })),
      total,
    };
  }

  // 获取境界排行榜
  getRealmLeaderboard(limit: number = 100, offset: number = 0): LeaderboardResult {
    const stmt = db.prepare(`
      SELECT
        u.id as user_id,
        u.username,
        u.nickname,
        u.avatar,
        uc.realm_level,
        uc.realm_name,
        uc.realm_level as score
      FROM users u
      JOIN user_cultivation uc ON u.id = uc.user_id
      WHERE u.status = 1
      ORDER BY uc.realm_level DESC, uc.total_qi DESC
      LIMIT ? OFFSET ?
    `);

    const countStmt = db.prepare(`
      SELECT COUNT(*) as total FROM users WHERE status = 1
    `);

    const entries = stmt.all(limit, offset) as Omit<LeaderboardEntry, 'rank'>[];
    const total = (countStmt.get() as { total: number }).total;

    return {
      type: 'realm',
      entries: entries.map((entry, index) => ({
        ...entry,
        rank: offset + index + 1,
      })),
      total,
    };
  }
}

export const leaderboardService = new LeaderboardService();
