import db, { withTransactionSync } from './database';
import { v4 as uuidv4 } from 'uuid';

export interface ChatRoom {
  id: string;
  type: string;
  name: string | null;
  sect_id: string | null;
  last_message: string | null;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatRoomMember {
  id: string;
  room_id: string;
  user_id: string;
  last_read_at: string | null;
  created_at: string;
}

export interface Message {
  id: string;
  room_id: string;
  sender_id: string;
  content: string;
  type: string;
  is_system: number;
  created_at: string;
}

export interface SectAnnouncement {
  id: string;
  sect_id: string;
  author_id: string;
  title: string;
  content: string;
  pinned: number;
  created_at: string;
  updated_at: string;
}

class MessageRepository {
  // ==================== 私聊 ====================

  getOrCreatePrivateRoom(userId1: string, userId2: string): ChatRoom {
    return withTransactionSync(() => {
      const existing = db.prepare(`
        SELECT cr.* FROM chat_rooms cr
        JOIN chat_room_members m1 ON cr.id = m1.room_id AND m1.user_id = ?
        JOIN chat_room_members m2 ON cr.id = m2.room_id AND m2.user_id = ?
        WHERE cr.type = 'private'
      `).get(userId1, userId2) as ChatRoom | undefined;

      if (existing) return existing;

      const id = uuidv4();
      const now = new Date().toISOString();
      db.prepare('INSERT INTO chat_rooms (id, type, created_at, updated_at) VALUES (?, ?, ?, ?)')
        .run(id, 'private', now, now);
      db.prepare('INSERT INTO chat_room_members (id, room_id, user_id, created_at) VALUES (?, ?, ?, ?)')
        .run(uuidv4(), id, userId1, now);
      db.prepare('INSERT INTO chat_room_members (id, room_id, user_id, created_at) VALUES (?, ?, ?, ?)')
        .run(uuidv4(), id, userId2, now);

      return this.findRoomById(id)!;
    });
  }

  findRoomById(id: string): ChatRoom | null {
    return db.prepare('SELECT * FROM chat_rooms WHERE id = ?').get(id) as ChatRoom | null;
  }

  getUserRooms(userId: string): (ChatRoom & { unread_count: number; peer_name: string; peer_avatar: string | null })[] {
    return db.prepare(`
      SELECT cr.*,
        (SELECT COUNT(*) FROM messages msg WHERE msg.room_id = cr.id AND msg.created_at > COALESCE(m.last_read_at, '1970-01-01') AND msg.sender_id != ?) as unread_count,
        u.nickname as peer_name,
        u.avatar as peer_avatar
      FROM chat_rooms cr
      JOIN chat_room_members m ON cr.id = m.room_id AND m.user_id = ?
      LEFT JOIN chat_room_members m2 ON cr.id = m2.room_id AND m2.user_id != ?
      LEFT JOIN users u ON m2.user_id = u.id
      WHERE cr.type = 'private'
      ORDER BY cr.last_message_at DESC NULLS LAST, cr.updated_at DESC
    `).all(userId, userId, userId) as any[];
  }

  getRoomMessages(roomId: string, limit: number = 50, before?: string): (Message & { sender_name: string; sender_avatar: string | null })[] {
    if (before) {
      return db.prepare(`
        SELECT m.*, u.nickname as sender_name, u.avatar as sender_avatar
        FROM messages m
        JOIN users u ON m.sender_id = u.id
        WHERE m.room_id = ? AND m.created_at < ?
        ORDER BY m.created_at DESC LIMIT ?
      `).all(roomId, before, limit) as any[];
    }
    return db.prepare(`
      SELECT m.*, u.nickname as sender_name, u.avatar as sender_avatar
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      WHERE m.room_id = ?
      ORDER BY m.created_at DESC LIMIT ?
    `).all(roomId, limit) as any[];
  }

  sendMessage(roomId: string, senderId: string, content: string, type: string = 'text'): Message {
    return withTransactionSync(() => {
      const id = uuidv4();
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO messages (id, room_id, sender_id, content, type, is_system, created_at)
        VALUES (?, ?, ?, ?, ?, 0, ?)
      `).run(id, roomId, senderId, content, type, now);

      const preview = content.length > 50 ? content.substring(0, 50) + '...' : content;
      db.prepare('UPDATE chat_rooms SET last_message = ?, last_message_at = ?, updated_at = ? WHERE id = ?')
        .run(preview, now, now, roomId);

      return db.prepare('SELECT * FROM messages WHERE id = ?').get(id) as Message;
    });
  }

  getUnreadCount(roomId: string, userId: string): number {
    const member = db.prepare('SELECT last_read_at FROM chat_room_members WHERE room_id = ? AND user_id = ?')
      .get(roomId, userId) as { last_read_at: string | null } | undefined;
    if (!member) return 0;

    if (!member.last_read_at) {
      const result = db.prepare('SELECT COUNT(*) as count FROM messages WHERE room_id = ?')
        .get(roomId) as { count: number };
      return result.count;
    }
    const result = db.prepare('SELECT COUNT(*) as count FROM messages WHERE room_id = ? AND created_at > ?')
      .get(roomId, member.last_read_at) as { count: number };
    return result.count;
  }

  markRoomRead(roomId: string, userId: string): void {
    db.prepare('UPDATE chat_room_members SET last_read_at = ? WHERE room_id = ? AND user_id = ?')
      .run(new Date().toISOString(), roomId, userId);
  }

  isRoomMember(roomId: string, userId: string): boolean {
    const result = db.prepare('SELECT id FROM chat_room_members WHERE room_id = ? AND user_id = ?')
      .get(roomId, userId);
    return !!result;
  }

  removeSectRoomMember(sectId: string, userId: string): void {
    db.prepare(`
      DELETE FROM chat_room_members
      WHERE user_id = ? AND room_id IN (
        SELECT id FROM chat_rooms WHERE sect_id = ? AND type = 'sect'
      )
    `).run(userId, sectId);
  }

  // ==================== 宗门聊天 ====================

  getOrCreateSectRoom(sectId: string): ChatRoom {
    const existing = db.prepare('SELECT * FROM chat_rooms WHERE sect_id = ? AND type = ?')
      .get(sectId, 'sect') as ChatRoom | undefined;
    if (existing) return existing;

    const id = uuidv4();
    const now = new Date().toISOString();
    const sect = db.prepare('SELECT name FROM sects WHERE id = ?').get(sectId) as { name: string } | undefined;
    db.prepare('INSERT INTO chat_rooms (id, type, name, sect_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, 'sect', sect ? `${sect.name}宗门频道` : '宗门频道', sectId, now, now);

    return this.findRoomById(id)!;
  }

  // ==================== 宗门公告 ====================

  createAnnouncement(sectId: string, authorId: string, title: string, content: string, pinned: number = 0): SectAnnouncement {
    const id = uuidv4();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO sect_announcements (id, sect_id, author_id, title, content, pinned, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, sectId, authorId, title, content, pinned, now, now);

    return db.prepare('SELECT * FROM sect_announcements WHERE id = ?').get(id) as SectAnnouncement;
  }

  getAnnouncements(sectId: string, limit: number = 20): (SectAnnouncement & { author_name: string })[] {
    return db.prepare(`
      SELECT sa.*, u.nickname as author_name
      FROM sect_announcements sa
      JOIN users u ON sa.author_id = u.id
      WHERE sa.sect_id = ?
      ORDER BY sa.pinned DESC, sa.created_at DESC
      LIMIT ?
    `).all(sectId, limit) as any[];
  }

  deleteAnnouncement(announcementId: string, sectId: string): boolean {
    const result = db.prepare('DELETE FROM sect_announcements WHERE id = ? AND sect_id = ?')
      .run(announcementId, sectId);
    return result.changes > 0;
  }
}

export const messageRepository = new MessageRepository();
