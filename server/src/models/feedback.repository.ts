import db from './database';
import { v4 as uuidv4 } from 'uuid';

export interface UserFeedback {
  id: string;
  user_id: string;
  type: string; // bug, suggestion, complaint, other
  content: string;
  images: string | null; // JSON array of image URLs
  status: string; // pending, processing, resolved, closed
  reply: string | null;
  replied_at: string | null;
  created_at: string;
}

export interface CreateFeedbackData {
  type: string;
  content: string;
  images?: string[];
}

export class FeedbackRepository {
  // 创建反馈
  async create(userId: string, data: CreateFeedbackData): Promise<UserFeedback> {
    const id = uuidv4();
    const now = new Date().toISOString();

    await db.run(
      `INSERT INTO user_feedbacks (id, user_id, type, content, images, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
      [id, userId, data.type, data.content, data.images ? JSON.stringify(data.images) : null, now]
    );

    return (await this.findById(id))!;
  }

  // 根据ID查找
  async findById(id: string): Promise<UserFeedback | null> {
    return (await db.get('SELECT * FROM user_feedbacks WHERE id = ?', [id])) as UserFeedback | null;
  }

  // 获取用户反馈列表
  async findByUserId(userId: string, limit: number = 20, offset: number = 0): Promise<UserFeedback[]> {
    return (await db.all(
      `SELECT * FROM user_feedbacks
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [userId, limit, offset]
    )) as UserFeedback[];
  }

  // 获取所有反馈（管理后台用）
  async findAll(status: string | null, limit: number = 50, offset: number = 0): Promise<UserFeedback[]> {
    let sql = 'SELECT f.*, u.username, u.nickname FROM user_feedbacks f JOIN users u ON f.user_id = u.id';
    const params: any[] = [];

    if (status) {
      sql += ' WHERE f.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY f.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    return (await db.all(sql, params)) as UserFeedback[];
  }

  // 更新状态
  async updateStatus(id: string, status: string): Promise<boolean> {
    const result = await db.run('UPDATE user_feedbacks SET status = ? WHERE id = ?', [status, id]);
    return result.changes > 0;
  }

  // 回复反馈
  async reply(id: string, reply: string): Promise<boolean> {
    const now = new Date().toISOString();
    const result = await db.run(
      `UPDATE user_feedbacks
       SET reply = ?, replied_at = ?, status = 'resolved'
       WHERE id = ?`,
      [reply, now, id]
    );
    return result.changes > 0;
  }

  // 删除反馈
  async delete(id: string, userId: string): Promise<boolean> {
    const result = await db.run('DELETE FROM user_feedbacks WHERE id = ? AND user_id = ?', [id, userId]);
    return result.changes > 0;
  }

  // 统计
  async countByStatus(status: string): Promise<number> {
    const row = (await db.get('SELECT COUNT(*) as count FROM user_feedbacks WHERE status = ?', [status])) as { count: string } | undefined;
    return parseInt(row?.count ?? '0');
  }

  // 统计用户反馈数量
  async countByUserId(userId: string): Promise<number> {
    const row = (await db.get('SELECT COUNT(*) as count FROM user_feedbacks WHERE user_id = ?', [userId])) as { count: string } | undefined;
    return parseInt(row?.count ?? '0');
  }
}

export const feedbackRepository = new FeedbackRepository();