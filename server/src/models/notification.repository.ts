import db from './database';
import { v4 as uuidv4 } from 'uuid';

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  content: string | null;
  data: string | null;
  is_read: number;
  created_at: string;
  read_at: string | null;
}

export type NotificationType = 'friend_request' | 'friend_accepted' | 'sect_invite' | 'sect_announcement' | 'achievement_unlocked' | 'tribulation_reminder' | 'breakthrough_available' | 'vip_expiring' | 'system';

class NotificationRepository {
  create(userId: string, type: NotificationType | string, title: string, content?: string, data?: Record<string, any>): Notification {
    const id = uuidv4();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, content, data, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `).run(id, userId, type, title, content || null, data ? JSON.stringify(data) : null, now);

    return this.findById(id)!;
  }

  findById(id: string): Notification | null {
    return db.prepare('SELECT * FROM notifications WHERE id = ?').get(id) as Notification | null;
  }

  findByUser(userId: string, limit: number = 50, offset: number = 0): Notification[] {
    return db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?')
      .all(userId, limit, offset) as Notification[];
  }

  getUnreadCount(userId: string): number {
    const result = db.prepare('SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(userId) as { count: number };
    return result.count;
  }

  markAsRead(userId: string, notificationId?: string): number {
    if (notificationId) {
      const result = db.prepare('UPDATE notifications SET is_read = 1, read_at = ? WHERE id = ? AND user_id = ? AND is_read = 0')
        .run(new Date().toISOString(), notificationId, userId);
      return result.changes;
    }
    const result = db.prepare('UPDATE notifications SET is_read = 1, read_at = ? WHERE user_id = ? AND is_read = 0')
      .run(new Date().toISOString(), userId);
    return result.changes;
  }

  deleteById(userId: string, notificationId: string): boolean {
    const result = db.prepare('DELETE FROM notifications WHERE id = ? AND user_id = ?')
      .run(notificationId, userId);
    return result.changes > 0;
  }

  deleteOldNotifications(daysOld: number = 90): number {
    const cutoff = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000).toISOString();
    const result = db.prepare('DELETE FROM notifications WHERE created_at < ? AND is_read = 1')
      .run(cutoff);
    return result.changes;
  }
}

export const notificationRepository = new NotificationRepository();
