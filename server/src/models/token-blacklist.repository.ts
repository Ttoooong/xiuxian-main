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
      INSERT INTO token_blacklist (id, token_jti, user_id, revoked_at, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, jti, userId, now, expiresAtDate, now);
  }

  isBlacklisted(jti: string): boolean {
    const result = db.prepare(`
      SELECT 1 FROM token_blacklist WHERE token_jti = ? LIMIT 1
    `).get(jti);
    return result !== null;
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
