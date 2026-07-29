/**
 * 风控服务
 *
 * 检测异常行为模式：
 * - 同一用户 5 分钟内多次支付失败 → 锁定
 * - 异常 IP 登录
 * - 异常设备
 * - 短时间内高频请求
 *
 * 生产环境建议集成第三方风控系统（同盾/数美）。
 */
import db from '../models/database';

interface RiskRule {
  name: string;
  windowMs: number;        // 时间窗口毫秒
  maxAttempts: number;     // 窗口内最大尝试次数
  blockDurationMs: number; // 锁定持续时间
}

const RULES: RiskRule[] = [
  { name: 'payment_failure', windowMs: 5 * 60 * 1000, maxAttempts: 3, blockDurationMs: 30 * 60 * 1000 },
  { name: 'login_failure', windowMs: 15 * 60 * 1000, maxAttempts: 5, blockDurationMs: 60 * 60 * 1000 },
  { name: 'sms_verification', windowMs: 60 * 60 * 1000, maxAttempts: 10, blockDurationMs: 2 * 60 * 60 * 1000 },
];

export class RiskControlService {
  // 记录风控事件
  async recordEvent(key: string, eventType: string): Promise<void> {
    try {
      await db.run(
        `INSERT INTO risk_events (event_key, event_type, created_at)
         VALUES (?, ?, ?)`,
        [key, eventType, new Date().toISOString()]
      );
    } catch {
      // 风控记录不能阻塞主流程
    }
  }

  // 检查是否被锁定
  async isBlocked(key: string): Promise<boolean> {
    const blocked = await db.get(
      `SELECT * FROM risk_blocks
       WHERE blocked_key = ? AND expires_at > ?
       LIMIT 1`,
      [key, new Date().toISOString()]
    );
    return !!blocked;
  }

  // 检查并评估风险
  async check(eventKey: string, eventType: string): Promise<{ allowed: boolean; reason?: string }> {
    // 先检查是否已被锁定
    const blocked = await this.isBlocked(eventKey);
    if (blocked) {
      return { allowed: false, reason: '操作过于频繁，请稍后再试' };
    }

    // 找对应规则
    const rule = RULES.find(r => r.name === eventType);
    if (!rule) {
      return { allowed: true };
    }

    // 统计时间窗口内的事件数
    const windowStart = new Date(Date.now() - rule.windowMs).toISOString();
    const count = await db.get(
      `SELECT COUNT(*) as cnt FROM risk_events
       WHERE event_key = ? AND event_type = ? AND created_at > ?`,
      [eventKey, eventType, windowStart]
    ) as { cnt: number } | undefined;

    if (count && count.cnt >= rule.maxAttempts) {
      // 触发锁定
      const expiresAt = new Date(Date.now() + rule.blockDurationMs).toISOString();
      await db.run(
        `INSERT INTO risk_blocks (blocked_key, rule_name, expires_at, created_at)
         VALUES (?, ?, ?, ?)`,
        [eventKey, rule.name, expiresAt, new Date().toISOString()]
      );
      return { allowed: false, reason: '操作过于频繁，已临时锁定' };
    }

    return { allowed: true };
  }
}

export const riskControlService = new RiskControlService();