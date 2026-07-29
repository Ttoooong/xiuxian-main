/**
 * 宗门禁言服务
 */

import db from '../models/database';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';
import { wsBroadcaster } from '../ws/ws-broadcaster';

export type MuteDuration = '1h' | '24h' | 'permanent';

const DURATION_MAP: Record<MuteDuration, number | null> = {
  '1h': 60 * 60,
  '24h': 24 * 60 * 60,
  'permanent': null,
};

export class SectMuteService {
  async mute(
    sectId: string,
    operatorId: string,
    targetUserId: string,
    duration: MuteDuration,
    reason?: string,
  ): Promise<{ id: string; expires_at: string | null }> {
    const seconds = DURATION_MAP[duration];
    const now = new Date();
    const expiresAt = seconds === null ? null : new Date(now.getTime() + seconds * 1000).toISOString();
    const id = uuidv4();

    await db.run(
      `INSERT INTO sect_mutes (id, sect_id, user_id, operator_id, duration_seconds, reason, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, sectId, targetUserId, operatorId, seconds ?? 0, reason || null, expiresAt || new Date(now.getTime() + 100 * 365 * 24 * 3600 * 1000).toISOString(), now.toISOString()]
    );

    // 广播给被禁言者
    wsBroadcaster.toUser(targetUserId, 'notification', {
      type: 'sect_muted',
      sect_id: sectId,
      duration,
      reason,
      expires_at: expiresAt,
    }, { topic: `user:${targetUserId}`, persist: false });

    return { id, expires_at: expiresAt };
  }

  async unmute(sectId: string, operatorId: string, targetUserId: string): Promise<boolean> {
    const result = await db.run(
      `DELETE FROM sect_mutes WHERE sect_id = ? AND user_id = ?`,
      [sectId, targetUserId]
    );
    if (result.changes > 0) {
      wsBroadcaster.toUser(targetUserId, 'notification', {
        type: 'sect_unmuted',
        sect_id: sectId,
      }, { topic: `user:${targetUserId}`, persist: false });
    }
    return result.changes > 0;
  }

  async isMuted(sectId: string, userId: string): Promise<boolean> {
    const row = (await db.get(
      `SELECT expires_at FROM sect_mutes WHERE sect_id = ? AND user_id = ?`,
      [sectId, userId]
    )) as { expires_at: string } | undefined;
    if (!row) return false;
    if (!row.expires_at) return true; // permanent
    return new Date(row.expires_at).getTime() > Date.now();
  }

  async getMutedMembers(sectId: string): Promise<any[]> {
    return (await db.all(
      `SELECT sm.*, u.nickname, u.username, op.nickname as operator_name
       FROM sect_mutes sm
       JOIN users u ON sm.user_id = u.id
       JOIN users op ON sm.operator_id = op.id
       WHERE sm.sect_id = ?
       ORDER BY sm.created_at DESC`,
      [sectId]
    )) as any[];
  }

  /**
   * 定时清理过期禁言
   */
  async cleanupExpired(): Promise<number> {
    const result = await db.run(
      `DELETE FROM sect_mutes WHERE expires_at IS NOT NULL AND expires_at < ?`,
      [new Date().toISOString()]
    );
    return result.changes;
  }
}

export const sectMuteService = new SectMuteService();