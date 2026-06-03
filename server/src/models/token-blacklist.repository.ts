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
  add(jti: string, userId: string, expiresAt: number): void {
    const id = uuidv4();
    const expiresAtDate = new Date(expiresAt * 1000).toISOString();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT OR IGNORE INTO token_blacklist (id, token_jti, user_id, revoked_at, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, jti, userId, now, expiresAtDate, now);
  }

  isBlacklisted(jti: string): boolean {
    const result = db.prepare(`
      SELECT 1 FROM token_blacklist WHERE token_jti = ? LIMIT 1
    `).get(jti);
    return result !== null;
  }

  // 废除指定用户的所有 token（密码变更时调用）
  revokeUserTokens(userId: string): void {
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 365 * 86400000).toISOString();
    const jti = `user_revoke_${userId}`;

    // 先尝试更新已有的撤销记录
    const result = db.prepare(`
      UPDATE token_blacklist SET revoked_at = ?, expires_at = ?
      WHERE token_jti = ?
    `).run(now, expiresAt, jti);

    // 如果没有已有的撤销记录，则插入新记录
    if (result.changes === 0) {
      db.prepare(`
        INSERT INTO token_blacklist (id, token_jti, user_id, revoked_at, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), jti, userId, now, expiresAt, now);
    }
  }

  // 获取用户 token 撤销时间（密码变更时间）
  getUserRevokedAt(userId: string): string | null {
    const result = db.prepare(`
      SELECT revoked_at FROM token_blacklist WHERE token_jti = ?
    `).get(`user_revoke_${userId}`) as { revoked_at: string } | null;
    return result?.revoked_at || null;
  }

  cleanup(): number {
    const now = new Date().toISOString();
    const result = db.prepare(`
      DELETE FROM token_blacklist WHERE expires_at < ?
    `).run(now);
    return result.changes;
  }
}

export const tokenBlacklistRepository = new TokenBlacklistRepository();
