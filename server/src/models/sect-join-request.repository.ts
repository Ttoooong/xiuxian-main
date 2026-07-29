import { v4 as uuidv4 } from 'uuid';
import db from './database';

export type JoinRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface SectJoinRequest {
  id: string;
  sect_id: string;
  user_id: string;
  applicant_note: string | null;
  status: JoinRequestStatus;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  review_note: string | null;
}

export interface JoinRequestWithUser extends SectJoinRequest {
  nickname: string;
  avatar: string | null;
  realm_level: number;
}

/**
 * 宗门加入申请仓库。
 *
 * 状态机：pending → (approved | rejected | cancelled)
 * 唯一约束 (sect_id, user_id, status) 限制同 (宗门, 用户) 至多一条 pending 记录。
 */
class SectJoinRequestRepository {
  async create(sectId: string, userId: string, applicantNote?: string | null): Promise<SectJoinRequest> {
    const id = uuidv4();
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO sect_join_requests
        (id, sect_id, user_id, applicant_note, status, created_at)
       VALUES (?, ?, ?, ?, 'pending', ?)`,
      [id, sectId, userId, applicantNote ?? null, now]
    );
    return (await this.findById(id)) as SectJoinRequest;
  }

  async findById(id: string): Promise<SectJoinRequest | null> {
    const row = (await db.get('SELECT * FROM sect_join_requests WHERE id = ?', [id])) as SectJoinRequest | undefined;
    return row ?? null;
  }

  async findPendingByUserAndSect(sectId: string, userId: string): Promise<SectJoinRequest | null> {
    const row = (await db.get(
      `SELECT * FROM sect_join_requests
       WHERE sect_id = ? AND user_id = ? AND status = 'pending'
       LIMIT 1`,
      [sectId, userId]
    )) as SectJoinRequest | undefined;
    return row ?? null;
  }

  /** 宗门内待审批列表（带用户基本信息），最新在前 */
  async listPendingBySect(sectId: string, limit = 50): Promise<JoinRequestWithUser[]> {
    return (await db.all(
      `SELECT jr.*, u.nickname, u.avatar, u.realm_level
       FROM sect_join_requests jr
       JOIN users u ON jr.user_id = u.id
       WHERE jr.sect_id = ? AND jr.status = 'pending'
       ORDER BY jr.created_at DESC
       LIMIT ?`,
      [sectId, limit]
    )) as JoinRequestWithUser[];
  }

  /** 用户自己的历史记录 */
  async listByUser(userId: string, limit = 50): Promise<SectJoinRequest[]> {
    return (await db.all(
      `SELECT * FROM sect_join_requests
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
      [userId, limit]
    )) as SectJoinRequest[];
  }

  async markReviewed(
    id: string,
    reviewerId: string,
    status: 'approved' | 'rejected',
    reviewNote?: string | null
  ): Promise<SectJoinRequest | null> {
    const now = new Date().toISOString();
    const result = await db.run(
      `UPDATE sect_join_requests
       SET status = ?, reviewed_at = ?, reviewed_by = ?, review_note = ?
       WHERE id = ? AND status = 'pending'`,
      [status, now, reviewerId, reviewNote ?? null, id]
    );
    if (result.changes === 0) return null;
    return this.findById(id);
  }

  async cancel(id: string, userId: string): Promise<SectJoinRequest | null> {
    const now = new Date().toISOString();
    const result = await db.run(
      `UPDATE sect_join_requests
       SET status = 'cancelled', reviewed_at = ?, reviewed_by = ?
       WHERE id = ? AND user_id = ? AND status = 'pending'`,
      [now, userId, id]
    );
    if (result.changes === 0) return null;
    return this.findById(id);
  }

  async countPendingBySect(sectId: string): Promise<number> {
    const row = (await db.get(
      `SELECT COUNT(*) as c FROM sect_join_requests
       WHERE sect_id = ? AND status = 'pending'`,
      [sectId]
    )) as { c: number } | undefined;
    return row?.c ?? 0;
  }
}

export const sectJoinRequestRepository = new SectJoinRequestRepository();