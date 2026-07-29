import db from './database';
import { config } from '../config';

export interface LoginAttemptRow {
  identifier: string;
  failed_count: number;
  first_failed_at: string | null;
  last_failed_at: string | null;
  locked_until: string | null;
  updated_at: string;
}

export interface LockStatus {
  locked: boolean;
  lockedUntil: Date | null;
  remainingSeconds: number;
}

/**
 * 登录失败计数 / 账号锁定仓储（T1.1）
 *
 * 策略：
 * - 同一 identifier（手机号）在 windowMinutes 窗口内累计失败 maxAttempts 次 → 锁定 lockMinutes。
 * - 登录成功立即清零。
 * - 锁定到期后（locked_until < now）下一次失败重新开始计数窗口。
 */
export class LoginAttemptRepository {
  private get maxAttempts(): number { return config.security.lockout.maxAttempts; }
  private get windowMs(): number { return config.security.lockout.windowMinutes * 60_000; }
  private get lockMs(): number { return config.security.lockout.lockMinutes * 60_000; }

  /** 判断当前是否处于锁定状态 */
  async getLockStatus(identifier: string): Promise<LockStatus> {
    const row = await db.get(
      'SELECT locked_until FROM login_attempts WHERE identifier = ?',
      [identifier]
    ) as { locked_until: string | null } | null;

    if (!row || !row.locked_until) {
      return { locked: false, lockedUntil: null, remainingSeconds: 0 };
    }
    const lockedUntil = new Date(row.locked_until);
    const remainingMs = lockedUntil.getTime() - Date.now();
    if (remainingMs <= 0) {
      return { locked: false, lockedUntil: null, remainingSeconds: 0 };
    }
    return { locked: true, lockedUntil, remainingSeconds: Math.ceil(remainingMs / 1000) };
  }

  /**
   * 记录一次失败。返回记录后的状态（是否触发锁定 + 剩余可尝试次数）。
   */
  async recordFailure(identifier: string): Promise<{ locked: boolean; remainingAttempts: number; remainingSeconds: number }> {
    const now = new Date();
    const row = await db.get(
      'SELECT identifier, failed_count, first_failed_at, locked_until FROM login_attempts WHERE identifier = ?',
      [identifier]
    ) as { identifier: string; failed_count: number; first_failed_at: string | null; locked_until: string | null } | null;

    // 计算新的失败计数：窗口过期或首次失败则从 1 开始
    let failedCount: number;
    let firstFailedAt: Date;
    const windowExpired = !row?.first_failed_at || (now.getTime() - new Date(row.first_failed_at).getTime() > this.windowMs);

    if (!row || windowExpired) {
      failedCount = 1;
      firstFailedAt = now;
    } else {
      failedCount = row.failed_count + 1;
      firstFailedAt = new Date(row.first_failed_at!);
    }

    let lockedUntil: Date | null = null;
    if (failedCount >= this.maxAttempts) {
      lockedUntil = new Date(now.getTime() + this.lockMs);
    }

    await db.run(
      `INSERT INTO login_attempts (identifier, failed_count, first_failed_at, last_failed_at, locked_until, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         failed_count = VALUES(failed_count),
         first_failed_at = VALUES(first_failed_at),
         last_failed_at = VALUES(last_failed_at),
         locked_until = VALUES(locked_until),
         updated_at = VALUES(updated_at)`,
      [identifier, failedCount, firstFailedAt, now, lockedUntil, now]
    );

    return {
      locked: lockedUntil !== null,
      remainingAttempts: Math.max(0, this.maxAttempts - failedCount),
      remainingSeconds: lockedUntil ? Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000) : 0,
    };
  }

  /** 登录成功：清除失败记录 */
  async clear(identifier: string): Promise<void> {
    await db.run('DELETE FROM login_attempts WHERE identifier = ?', [identifier]);
  }

  /** 清理已到期的锁定/过期窗口记录（由 cron 调用） */
  async cleanupExpired(): Promise<number> {
    const now = new Date();
    const windowStart = new Date(now.getTime() - this.windowMs);
    // 未锁定且失败窗口已过期的记录可安全删除
    const result = await db.run(
      `DELETE FROM login_attempts
       WHERE (locked_until IS NULL OR locked_until < ?)
         AND last_failed_at < ?`,
      [now, windowStart]
    );
    return result.changes;
  }
}

export const loginAttemptRepository = new LoginAttemptRepository();
