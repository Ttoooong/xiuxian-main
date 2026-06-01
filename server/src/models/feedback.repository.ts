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
  create(userId: string, data: CreateFeedbackData): UserFeedback {
    const id = uuidv4();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO user_feedbacks (id, user_id, type, content, images, status, created_at)
      VALUES (?, ?, ?, ?, ?, 'pending', ?)
    `);
    stmt.run(id, userId, data.type, data.content, data.images ? JSON.stringify(data.images) : null, now);

    return this.findById(id)!;
  }

  // 根据ID查找
  findById(id: string): UserFeedback | null {
    const stmt = db.prepare('SELECT * FROM user_feedbacks WHERE id = ?');
    return stmt.get(id) as UserFeedback | null;
  }

  // 获取用户反馈列表
  findByUserId(userId: string, limit: number = 20, offset: number = 0): UserFeedback[] {
    const stmt = db.prepare(`
      SELECT * FROM user_feedbacks 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `);
    return stmt.all(userId, limit, offset) as UserFeedback[];
  }

  // 获取所有反馈（管理后台用）
  findAll(status: string | null, limit: number = 50, offset: number = 0): UserFeedback[] {
    let sql = 'SELECT f.*, u.username, u.nickname FROM user_feedbacks f JOIN users u ON f.user_id = u.id';
    const params: any[] = [];

    if (status) {
      sql += ' WHERE f.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY f.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const stmt = db.prepare(sql);
    return stmt.all(...params) as UserFeedback[];
  }

  // 更新状态
  updateStatus(id: string, status: string): boolean {
    const stmt = db.prepare('UPDATE user_feedbacks SET status = ? WHERE id = ?');
    const result = stmt.run(status, id);
    return result.changes > 0;
  }

  // 回复反馈
  reply(id: string, reply: string): boolean {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE user_feedbacks 
      SET reply = ?, replied_at = ?, status = 'resolved' 
      WHERE id = ?
    `);
    const result = stmt.run(reply, now, id);
    return result.changes > 0;
  }

  // 删除反馈
  delete(id: string, userId: string): boolean {
    const stmt = db.prepare('DELETE FROM user_feedbacks WHERE id = ? AND user_id = ?');
    const result = stmt.run(id, userId);
    return result.changes > 0;
  }

  // 统计
  countByStatus(status: string): number {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM user_feedbacks WHERE status = ?');
    return (stmt.get(status) as { count: number }).count;
  }

  // 统计用户反馈数量
  countByUserId(userId: string): number {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM user_feedbacks WHERE user_id = ?');
    return (stmt.get(userId) as { count: number }).count;
  }
}

export const feedbackRepository = new FeedbackRepository();
