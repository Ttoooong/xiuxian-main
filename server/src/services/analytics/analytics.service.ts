import crypto from 'crypto';
import db from '../../models/database';
import { logger } from '../../utils/logger';

export interface AnalyticsEvent {
  event: string;
  params: Record<string, unknown>;
  timestamp: string;
}

export class AnalyticsService {
  async trackEvent(event: string, userId: string, params: Record<string, unknown> = {}): Promise<void> {
    try {
      await db.run(
        `INSERT INTO analytics_events (id, user_id, event, params, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [crypto.randomUUID(), userId, event, JSON.stringify(params), new Date().toISOString()],
      );
    } catch (err) {
      logger.error('Analytics track failed', { error: (err as Error).message, event });
    }
  }

  // 用户画像
  async getUserProfile(userId: string): Promise<Record<string, unknown>> {
    const events = await db.all(
      `SELECT event, COUNT(*) as cnt FROM analytics_events
       WHERE user_id = ? GROUP BY event`,
      [userId],
    );

    const cultivation = await db.get(
      `SELECT realm_level, realm_name, total_qi FROM user_cultivation WHERE user_id = ?`,
      [userId],
    );

    return {
      userId,
      events,
      cultivation,
    };
  }

  // 漏斗分析：注册 -> 首登 -> 首签 -> 首突破 -> 首次购买
  async getFunnelAnalysis(): Promise<Record<string, unknown>> {
    const steps = ['user_register', 'user_login', 'user_checkin', 'realm_breakthrough', 'purchase_vip'];
    const result: Record<string, number> = {};

    for (const step of steps) {
      const row = await db.get(
        `SELECT COUNT(DISTINCT user_id) as cnt FROM analytics_events WHERE event = ?`,
        [step],
      );
      result[step] = (row as any)?.cnt ?? 0;
    }

    return result;
  }

  // 留存分析
  async getRetentionAnalysis(): Promise<Record<string, unknown>> {
    const result: Record<string, number> = {};

    for (const day of [1, 7, 30]) {
      const row = await db.get(`
        SELECT COUNT(DISTINCT a.user_id) as cnt
        FROM analytics_events a
        WHERE a.event = 'user_login'
          AND a.user_id IN (
            SELECT DISTINCT user_id FROM analytics_events
            WHERE event = 'user_register'
              AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
          )
          AND a.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
      `, [day + 1, day]);
      result[`retention_${day}d`] = (row as any)?.cnt ?? 0;
    }

    return result;
  }
}

export const analyticsService = new AnalyticsService();