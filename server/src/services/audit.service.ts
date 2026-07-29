/**
 * 审计日志服务
 *
 * 职责：记录所有敏感操作（拉黑/踢人/禁言/撤回等）到 audit_logs 表
 *
 * 用法：
 *   AuditService.record(actorId, 'block_user', { type: 'user', id: targetId }, { reason: '骚扰' })
 */

import db from '../models/database';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';

export type AuditAction =
  | 'block_user'
  | 'unblock_user'
  | 'recall_message'
  | 'recall_rejected'
  | 'add_friend'
  | 'remove_friend'
  | 'transfer_friend'
  | 'join_sect'
  | 'leave_sect'
  | 'kick_sect'
  | 'mute_sect'
  | 'dismiss_sect'
  | 'submit_join_request'
  | 'approve_join_request'
  | 'reject_join_request'
  | 'cancel_join_request'
  | 'vip.purchase'
  | 'vip.auto_renew'
  | 'vip.cancel'
  | 'oauth.bind'
  | 'oauth.unbind'
  | 'sms.send'
  | 'password.change';

export interface AuditTarget {
  type: string;
  id: string;
}

export interface AuditMetadata {
  reason?: string;
  original_content?: string;
  duration_minutes?: number;
  room_id?: string;
  [key: string]: unknown;
}

class AuditService {
  /**
   * 便捷方法：记录审计日志（简化参数）
   */
  async log(params: { userId: string; action: AuditAction; detail?: string }): Promise<void> {
    await this.record(params.userId, params.action, { type: 'user', id: params.userId }, { detail: params.detail });
  }

  /**
   * 记录一条审计日志
   */
  async record(
    actorId: string,
    action: AuditAction,
    target: AuditTarget,
    metadata?: AuditMetadata,
  ): Promise<void> {
    try {
      const id = uuidv4();
      const metaJson = metadata ? JSON.stringify(metadata) : null;

      await db.run(
        `INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, metadata, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, actorId, action, target.type, target.id, metaJson, new Date().toISOString()],
      );

      logger.info(`Audit: ${action} actor=${actorId} target=${target.type}:${target.id}`);
    } catch (err) {
      // audit 失败不应影响主流程
      logger.error('Audit record failed', { error: (err as Error).message, action, actorId });
    }
  }

  /**
   * 查询审计日志（支持按 actor/action/时间范围过滤）
   */
  async query(params: {
    actorId?: string;
    action?: string;
    targetType?: string;
    targetId?: string;
    from?: string;
    to?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ rows: any[]; total: number }> {
    const conditions: string[] = [];
    const values: any[] = [];

    if (params.actorId) {
      conditions.push('actor_id = ?');
      values.push(params.actorId);
    }
    if (params.action) {
      conditions.push('action = ?');
      values.push(params.action);
    }
    if (params.targetType) {
      conditions.push('target_type = ?');
      values.push(params.targetType);
    }
    if (params.targetId) {
      conditions.push('target_id = ?');
      values.push(params.targetId);
    }
    if (params.from) {
      conditions.push('created_at >= ?');
      values.push(params.from);
    }
    if (params.to) {
      conditions.push('created_at <= ?');
      values.push(params.to);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = Math.min(params.limit ?? 50, 200);
    const offset = params.offset ?? 0;

    const countRow = await db.get(`SELECT COUNT(*) as total FROM audit_logs ${where}`, values);
    const rows = await db.all(
      `SELECT * FROM audit_logs ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...values, limit, offset],
    );

    return {
      rows,
      total: (countRow as any)?.total ?? 0,
    };
  }
}

export const auditService = new AuditService();
