import db from './database';
import { v4 as uuidv4 } from 'uuid';
import { wsBroadcaster } from '../ws/ws-broadcaster';

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  category: string;
  title: string;
  content: string | null;
  data: string | null;
  is_read: number;
  created_at: string;
  read_at: string | null;
}

export type NotificationType =
  | 'friend_request' | 'friend_accepted'
  | 'sect_invite' | 'sect_announcement'
  | 'achievement_unlocked' | 'tribulation_reminder'
  | 'breakthrough_available' | 'vip_expiring'
  | 'chat_message' | 'system'
  | 'gift_received' | 'post_liked' | 'post_commented' | 'mention';

// type → category 映射
function categoryFor(type: string): string {
  if (type.startsWith('friend')) return 'friend';
  if (type.startsWith('sect')) return 'sect';
  if (type === 'tribulation_reminder' || type === 'breakthrough_available') return 'tribulation';
  if (type === 'achievement_unlocked') return 'achievement';
  if (type === 'chat_message' || type === 'mention') return 'chat';
  if (type === 'gift_received' || type === 'post_liked' || type === 'post_commented') return 'social';
  return 'system';
}

class NotificationRepository {
  async create(
    userId: string,
    type: NotificationType | string,
    title: string,
    content?: string,
    data?: Record<string, any>,
    options?: { skipBroadcast?: boolean }
  ): Promise<Notification> {
    const id = uuidv4();
    const now = new Date().toISOString();
    const category = categoryFor(type);
    await db.run(
      `INSERT INTO notifications (id, user_id, type, category, title, content, data, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [id, userId, type, category, title, content || null, data ? JSON.stringify(data) : null, now]
    );
    const notification = (await this.findById(id))!;

    // 实时推送（默认开启，可通过 skipBroadcast 关闭）
    if (!options?.skipBroadcast) {
      try {
        void wsBroadcaster.toUserWithDnd(userId, 'notification', {
          id,
          type,
          category,
          title,
          content,
          data,
          created_at: now,
        }, { topic: `user:${userId}`, persist: false });
      } catch {
        // 推送失败不影响主流程
      }
    }

    return notification;
  }

  async findById(id: string): Promise<Notification | null> {
    return (await db.get('SELECT * FROM notifications WHERE id = ?', [id])) as Notification | null;
  }

  async findByUser(
    userId: string,
    limit: number = 50,
    offset: number = 0,
    category?: string
  ): Promise<Notification[]> {
    if (category && category !== 'all') {
      return (await db.all(
        'SELECT * FROM notifications WHERE user_id = ? AND category = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
        [userId, category, limit, offset]
      )) as Notification[];
    }
    return (await db.all(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [userId, limit, offset]
    )) as Notification[];
  }

  async getUnreadCount(userId: string, category?: string): Promise<number> {
    if (category && category !== 'all') {
      const result = (await db.get(
        'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0 AND category = ?',
        [userId, category]
      )) as { count: string };
      return parseInt(result.count);
    }
    const result = (await db.get(
      'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0',
      [userId]
    )) as { count: string };
    return parseInt(result.count);
  }

  async markAsRead(userId: string, notificationId?: string): Promise<number> {
    if (notificationId) {
      const result = await db.run(
        'UPDATE notifications SET is_read = 1, read_at = ? WHERE id = ? AND user_id = ? AND is_read = 0',
        [new Date().toISOString(), notificationId, userId]
      );
      return result.changes;
    }
    const result = await db.run(
      'UPDATE notifications SET is_read = 1, read_at = ? WHERE user_id = ? AND is_read = 0',
      [new Date().toISOString(), userId]
    );
    return result.changes;
  }

  async deleteById(userId: string, notificationId: string): Promise<boolean> {
    const result = await db.run('DELETE FROM notifications WHERE id = ? AND user_id = ?', [notificationId, userId]);
    return result.changes > 0;
  }

  async deleteOldNotifications(daysOld: number = 90): Promise<number> {
    const cutoff = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000).toISOString();
    const result = await db.run('DELETE FROM notifications WHERE created_at < ? AND is_read = 1', [cutoff]);
    return result.changes;
  }

  /**
   * 按分类返回未读数
   */
  async getUnreadCountsByCategory(userId: string): Promise<Record<string, number>> {
    const rows = (await db.all(
      `SELECT category, COUNT(*) as count FROM notifications
       WHERE user_id = ? AND is_read = 0
       GROUP BY category`,
      [userId]
    )) as { category: string; count: string }[];
    const map: Record<string, number> = { all: 0 };
    for (const r of rows) {
      map[r.category] = parseInt(r.count);
      map.all += parseInt(r.count);
    }
    return map;
  }
}

export const notificationRepository = new NotificationRepository();