import db from './database';
import { v4 as uuidv4 } from 'uuid';

export interface TokenBlacklistEntry {
  id: string;
  token_jti: string;
  user_id: string;
  revoked_at: string;
  expires_at: string;
  created_at: string;
}

export class TokenBlacklistRepository {
  async add(jti: string, userId: string, expiresAt: number): Promise<void> {
    const id = uuidv4();
    const expiresAtDate = new Date(expiresAt * 1000).toISOString();
    const now = new Date().toISOString();

    await db.run(
      `INSERT INTO token_blacklist (id, token_jti, user_id, revoked_at, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE token_jti = token_jti`,
      [id, jti, userId, now, expiresAtDate, now]
    );
  }

  async isBlacklisted(jti: string): Promise<boolean> {
    const result = await db.get(
      'SELECT 1 FROM token_blacklist WHERE token_jti = ? LIMIT 1',
      [jti]
    );
    return result !== null;
  }

  // 废除指定用户的所有 token（密码变更时调用）
  async revokeUserTokens(userId: string): Promise<void> {
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 365 * 86400000).toISOString();
    const jti = `user_revoke_${userId}`;

    // 先尝试更新已有的撤销记录
    const result = await db.run(
      'UPDATE token_blacklist SET revoked_at = ?, expires_at = ? WHERE token_jti = ?',
      [now, expiresAt, jti]
    );

    // 如果没有已有的撤销记录，则插入新记录
    if (result.changes === 0) {
      await db.run(
        `INSERT INTO token_blacklist (id, token_jti, user_id, revoked_at, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE token_jti = token_jti`,
        [uuidv4(), jti, userId, now, expiresAt, now]
      );
    }
  }

  // 获取用户 token 撤销时间（密码变更时间）
  async getUserRevokedAt(userId: string): Promise<string | null> {
    const result = await db.get(
      'SELECT revoked_at FROM token_blacklist WHERE token_jti = ?',
      [`user_revoke_${userId}`]
    ) as { revoked_at: string } | null;
    return result?.revoked_at || null;
  }

  async cleanup(): Promise<number> {
    const now = new Date().toISOString();
    const result = await db.run(
      'DELETE FROM token_blacklist WHERE expires_at < ?',
      [now]
    );
    return result.changes;
  }
}

export const tokenBlacklistRepository = new TokenBlacklistRepository();
