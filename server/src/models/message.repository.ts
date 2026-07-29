import db, { withTransaction } from './database';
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
  client_msg_id: string | null;
  reply_to_message_id: string | null;
  edited_at: string | null;
  recalled_at: string | null;
  media_url: string | null;
  media_meta: string | null;
  created_at: string;
  last_modified_at?: string | null;
}

export interface MessageReaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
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

// 撤回时限
const RECALL_LIMIT_MS = 2 * 60 * 1000;

class MessageRepository {
  // ==================== 私聊 ====================

  async getOrCreatePrivateRoom(userId1: string, userId2: string): Promise<ChatRoom> {
    return await withTransaction(async (tx) => {
      const existing = (await tx.get(
        `SELECT cr.* FROM chat_rooms cr
         JOIN chat_room_members m1 ON cr.id = m1.room_id AND m1.user_id = ?
         JOIN chat_room_members m2 ON cr.id = m2.room_id AND m2.user_id = ?
         WHERE cr.type = 'private'`,
        [userId1, userId2]
      )) as ChatRoom | undefined;

      if (existing) return existing;

      const id = uuidv4();
      const now = new Date().toISOString();
      await tx.run(
        'INSERT INTO chat_rooms (id, type, created_at, updated_at) VALUES (?, ?, ?, ?)',
        [id, 'private', now, now]
      );
      await tx.run(
        'INSERT INTO chat_room_members (id, room_id, user_id, created_at) VALUES (?, ?, ?, ?)',
        [uuidv4(), id, userId1, now]
      );
      await tx.run(
        'INSERT INTO chat_room_members (id, room_id, user_id, created_at) VALUES (?, ?, ?, ?)',
        [uuidv4(), id, userId2, now]
      );

      return (await this.findRoomById(id))!;
    });
  }

  async findRoomById(id: string): Promise<ChatRoom | null> {
    return (await db.get('SELECT * FROM chat_rooms WHERE id = ?', [id])) as ChatRoom | null;
  }

  async getUserRooms(userId: string): Promise<(ChatRoom & { unread_count: number; peer_name: string; peer_avatar: string | null; peer_id: string | null })[]> {
    return (await db.all(
      `SELECT cr.*,
        (SELECT COUNT(*) FROM messages msg WHERE msg.room_id = cr.id AND msg.created_at > COALESCE(m.last_read_at, '1970-01-01') AND msg.sender_id != ? AND msg.recalled_at IS NULL) as unread_count,
        u.id as peer_id,
        u.nickname as peer_name,
        u.avatar as peer_avatar
       FROM chat_rooms cr
       JOIN chat_room_members m ON cr.id = m.room_id AND m.user_id = ?
       LEFT JOIN chat_room_members m2 ON cr.id = m2.room_id AND m2.user_id != ?
       LEFT JOIN users u ON m2.user_id = u.id
       WHERE cr.type = 'private'
       ORDER BY cr.last_message_at IS NULL, cr.last_message_at DESC, cr.updated_at DESC`,
      [userId, userId, userId]
    )) as any[];
  }

  async getRoomMessages(
    roomId: string,
    limit: number = 50,
    before?: string
  ): Promise<(Message & { sender_name: string; sender_avatar: string | null })[]> {
    if (before) {
      return (await db.all(
        `SELECT m.*, u.nickname as sender_name, u.avatar as sender_avatar
         FROM messages m
         JOIN users u ON m.sender_id = u.id
         WHERE m.room_id = ? AND m.created_at < ?
         ORDER BY m.created_at DESC LIMIT ?`,
        [roomId, before, limit]
      )) as any[];
    }
    return (await db.all(
      `SELECT m.*, u.nickname as sender_name, u.avatar as sender_avatar
       FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE m.room_id = ?
       ORDER BY m.created_at DESC LIMIT ?`,
      [roomId, limit]
    )) as any[];
  }

  async sendMessage(
    roomId: string,
    senderId: string,
    content: string,
    type: string = 'text',
    options?: {
      clientMsgId?: string;
      replyToMessageId?: string;
      mediaUrl?: string;
      mediaMeta?: any;
    },
  ): Promise<Message> {
    return await withTransaction(async (tx) => {
      const id = uuidv4();
      const now = new Date().toISOString();
      const mediaMetaJson = options?.mediaMeta ? JSON.stringify(options.mediaMeta) : null;
      await tx.run(
        `INSERT INTO messages (id, room_id, sender_id, content, type, is_system, client_msg_id, reply_to_message_id, media_url, media_meta, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
        [
          id,
          roomId,
          senderId,
          content,
          type,
          options?.clientMsgId || null,
          options?.replyToMessageId || null,
          options?.mediaUrl || null,
          mediaMetaJson,
          now,
        ]
      );

      const preview = content.length > 50 ? content.substring(0, 50) + '...' : content;
      await tx.run(
        'UPDATE chat_rooms SET last_message = ?, last_message_at = ?, updated_at = ? WHERE id = ?',
        [preview, now, now, roomId]
      );

      return (await tx.get('SELECT * FROM messages WHERE id = ?', [id])) as Message;
    });
  }

  async findById(messageId: string): Promise<Message | null> {
    return (await db.get('SELECT * FROM messages WHERE id = ?', [messageId])) as Message | null;
  }

  /**
   * 撤回消息：仅 sender，2 分钟内
   */
  async recallMessage(messageId: string, userId: string): Promise<{ ok: boolean; reason?: string; message?: Message }> {
    const msg = await this.findById(messageId);
    if (!msg) return { ok: false, reason: '消息不存在' };
    if (msg.sender_id !== userId) return { ok: false, reason: '无权撤回他人消息' };
    if (msg.recalled_at) return { ok: false, reason: '消息已撤回' };
    const age = Date.now() - new Date(msg.created_at).getTime();
    if (age > RECALL_LIMIT_MS) return { ok: false, reason: '已超过 2 分钟，无法撤回' };

    const now = new Date().toISOString();
    await db.run(
      `UPDATE messages SET recalled_at = ?, content = ? WHERE id = ?`,
      [now, '此消息已被撤回', messageId]
    );
    return { ok: true, message: (await this.findById(messageId))! };
  }

  /**
   * 编辑消息：仅 sender，2 分钟内
   * 多端同步：server-wins — clientLastModifiedAt < server.last_modified_at 时拒绝
   */
  async editMessage(
    messageId: string,
    userId: string,
    newContent: string,
    clientLastModifiedAt?: string | null,
  ): Promise<{ ok: boolean; reason?: string; conflict?: boolean; message?: Message }> {
    const msg = await this.findById(messageId);
    if (!msg) return { ok: false, reason: '消息不存在' };
    if (msg.sender_id !== userId) return { ok: false, reason: '无权编辑他人消息' };
    if (msg.recalled_at) return { ok: false, reason: '消息已撤回' };
    const age = Date.now() - new Date(msg.created_at).getTime();
    if (age > RECALL_LIMIT_MS) return { ok: false, reason: '已超过 2 分钟，无法编辑' };

    // T1.3 server-wins：客户端 last_modified_at 比服务端旧 → 服务端覆盖
    if (clientLastModifiedAt) {
      const serverLMA = msg.last_modified_at
        ? new Date(msg.last_modified_at).getTime()
        : new Date(msg.created_at).getTime();
      const clientLMA = new Date(clientLastModifiedAt).getTime();
      if (!isNaN(clientLMA) && !isNaN(serverLMA) && clientLMA < serverLMA) {
        return {
          ok: false,
          conflict: true,
          reason: '服务端版本更新，请刷新后再编辑',
          message: msg,
        };
      }
    }

    const now = new Date().toISOString();
    await db.run(
      `UPDATE messages SET content = ?, edited_at = ? WHERE id = ?`,
      [newContent, now, messageId]
    );
    return { ok: true, message: (await this.findById(messageId))! };
  }

  /**
   * 搜索消息（关键字 + 房间范围 + 用户范围）
   */
  async searchMessages(
    userId: string,
    keyword: string,
    options?: { roomId?: string; limit?: number; offset?: number }
  ): Promise<(Message & { sender_name: string; sender_avatar: string | null; room_name: string | null })[]> {
    const limit = Math.min(options?.limit ?? 50, 200);
    const offset = options?.offset ?? 0;
    const params: any[] = [userId, `%${keyword}%`, limit, offset];

    let roomClause = '';
    if (options?.roomId) {
      roomClause = ' AND m.room_id = ?';
      params.splice(2, 0, options.roomId);
    }

    return (await db.all(
      `SELECT m.*, u.nickname as sender_name, u.avatar as sender_avatar, cr.name as room_name
       FROM messages m
       JOIN chat_room_members crm ON m.room_id = crm.room_id AND crm.user_id = ?
       JOIN users u ON m.sender_id = u.id
       LEFT JOIN chat_rooms cr ON m.room_id = cr.id
       WHERE m.content LIKE ? AND m.recalled_at IS NULL ${roomClause}
       ORDER BY m.created_at DESC
       LIMIT ? OFFSET ?`,
      params
    )) as any[];
  }

  /**
   * 全局未读消息总数
   */
  async getTotalUnreadCount(userId: string): Promise<number> {
    const row = (await db.get(
      `SELECT COUNT(*) as count FROM messages m
       JOIN chat_room_members crm ON m.room_id = crm.room_id AND crm.user_id = ?
       WHERE m.sender_id != ? AND m.recalled_at IS NULL
         AND m.created_at > COALESCE(crm.last_read_at, '1970-01-01')`,
      [userId, userId]
    )) as { count: string } | undefined;
    return parseInt(row?.count ?? '0');
  }

  /**
   * 各房间未读数 map
   */
  async getUnreadCountByRoom(userId: string): Promise<Record<string, number>> {
    const rows = (await db.all(
      `SELECT m.room_id as room_id, COUNT(*) as count
       FROM messages m
       JOIN chat_room_members crm ON m.room_id = crm.room_id AND crm.user_id = ?
       WHERE m.sender_id != ? AND m.recalled_at IS NULL
         AND m.created_at > COALESCE(crm.last_read_at, '1970-01-01')
       GROUP BY m.room_id`,
      [userId, userId]
    )) as { room_id: string; count: string }[];
    const map: Record<string, number> = {};
    for (const r of rows) map[r.room_id] = parseInt(r.count);
    return map;
  }

  async getUnreadCount(roomId: string, userId: string): Promise<number> {
    const member = (await db.get(
      'SELECT last_read_at FROM chat_room_members WHERE room_id = ? AND user_id = ?',
      [roomId, userId]
    )) as { last_read_at: string | null } | undefined;
    if (!member) return 0;

    if (!member.last_read_at) {
      const result = (await db.get(
        'SELECT COUNT(*) as count FROM messages WHERE room_id = ? AND recalled_at IS NULL',
        [roomId]
      )) as { count: string } | undefined;
      return parseInt(result?.count ?? '0');
    }
    const result = (await db.get(
      'SELECT COUNT(*) as count FROM messages WHERE room_id = ? AND created_at > ? AND recalled_at IS NULL',
      [roomId, member.last_read_at]
    )) as { count: string } | undefined;
    return parseInt(result?.count ?? '0');
  }

  async markRoomRead(roomId: string, userId: string): Promise<void> {
    await db.run(
      'UPDATE chat_room_members SET last_read_at = ? WHERE room_id = ? AND user_id = ?',
      [new Date().toISOString(), roomId, userId]
    );
  }

  async isRoomMember(roomId: string, userId: string): Promise<boolean> {
    const result = await db.get(
      'SELECT id FROM chat_room_members WHERE room_id = ? AND user_id = ?',
      [roomId, userId]
    );
    return !!result;
  }

  /** 添加 room 成员（用于 sect 房间初始化时拉入用户） */
  async addRoomMember(roomId: string, userId: string): Promise<void> {
    await db.run(
      'INSERT INTO chat_room_members (id, room_id, user_id, created_at) VALUES (?, ?, ?, ?)',
      [uuidv4(), roomId, userId, new Date().toISOString()]
    );
  }

  async getRoomMembers(roomId: string): Promise<string[]> {
    const rows = (await db.all(
      'SELECT user_id FROM chat_room_members WHERE room_id = ?',
      [roomId]
    )) as { user_id: string }[];
    return rows.map(r => r.user_id);
  }

  /** 获取房间内除自己外的所有成员 user_id（用于私聊离线通知/黑名单） */
  async getOtherRoomMembers(roomId: string, excludeUserId: string): Promise<string[]> {
    const rows = (await db.all(
      'SELECT user_id FROM chat_room_members WHERE room_id = ? AND user_id != ?',
      [roomId, excludeUserId]
    )) as { user_id: string }[];
    return rows.map(r => r.user_id);
  }

  /** 用户所在的所有房间（基础信息：id + type） */
  async getUserRoomsBasic(userId: string): Promise<{ id: string; type: string }[]> {
    return (await db.all(
      `SELECT cr.id, cr.type FROM chat_rooms cr
       JOIN chat_room_members crm ON cr.id = crm.room_id
       WHERE crm.user_id = ?`,
      [userId]
    )) as { id: string; type: string }[];
  }

  async removeSectRoomMember(sectId: string, userId: string): Promise<void> {
    await db.run(
      `DELETE FROM chat_room_members
       WHERE user_id = ? AND room_id IN (
         SELECT id FROM chat_rooms WHERE sect_id = ? AND type = 'sect'
       )`,
      [userId, sectId]
    );
  }

  // ==================== 消息反应 ====================

  async addReaction(messageId: string, userId: string, emoji: string): Promise<MessageReaction | null> {
    // 已存在则跳过
    const existing = (await db.get(
      `SELECT * FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?`,
      [messageId, userId, emoji]
    )) as MessageReaction | undefined;
    if (existing) return existing;

    const id = uuidv4();
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO message_reactions (id, message_id, user_id, emoji, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [id, messageId, userId, emoji, now]
    );
    return (await db.get('SELECT * FROM message_reactions WHERE id = ?', [id])) as MessageReaction;
  }

  async removeReaction(messageId: string, userId: string, emoji: string): Promise<boolean> {
    const result = await db.run(
      `DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?`,
      [messageId, userId, emoji]
    );
    return result.changes > 0;
  }

  async getReactions(messageId: string): Promise<{ emoji: string; count: number; user_ids: string[] }[]> {
    const rows = (await db.all(
      `SELECT emoji, COUNT(*) as count, GROUP_CONCAT(user_id) as user_ids
       FROM message_reactions WHERE message_id = ?
       GROUP BY emoji`,
      [messageId]
    )) as { emoji: string; count: string; user_ids: string | null }[];
    return rows.map(r => ({
      emoji: r.emoji,
      count: parseInt(r.count),
      user_ids: r.user_ids ? r.user_ids.split(',') : [],
    }));
  }

  async getReactionsForMessages(messageIds: string[]): Promise<Record<string, { emoji: string; count: number; user_ids: string[] }[]>> {
    if (messageIds.length === 0) return {};
    const placeholders = messageIds.map(() => '?').join(',');
    const rows = (await db.all(
      `SELECT message_id, emoji, COUNT(*) as count, GROUP_CONCAT(user_id) as user_ids
       FROM message_reactions WHERE message_id IN (${placeholders})
       GROUP BY message_id, emoji`,
      messageIds
    )) as { message_id: string; emoji: string; count: string; user_ids: string | null }[];
    const map: Record<string, { emoji: string; count: number; user_ids: string[] }[]> = {};
    for (const r of rows) {
      if (!map[r.message_id]) map[r.message_id] = [];
      map[r.message_id].push({ emoji: r.emoji, count: parseInt(r.count), user_ids: r.user_ids ? r.user_ids.split(',') : [] });
    }
    return map;
  }

  // ==================== 离线消息 ====================

  async listOfflineMessages(userId: string, limit: number = 50): Promise<any[]> {
    return (await db.all(
      `SELECT * FROM offline_messages WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
      [userId, limit]
    )) as any[];
  }

  async markOfflineMessagesRead(userId: string): Promise<number> {
    const result = await db.run(
      `UPDATE offline_messages SET is_read = 1 WHERE user_id = ? AND is_read = 0`,
      [userId]
    );
    return result.changes;
  }

  // ==================== 批量删除/举报 ====================

  async deleteMessages(messageIds: string[], userId: string): Promise<number> {
    if (messageIds.length === 0) return 0;
    const placeholders = messageIds.map(() => '?').join(',');
    const result = await db.run(
      `DELETE FROM messages WHERE id IN (${placeholders}) AND sender_id = ?`,
      [...messageIds, userId]
    );
    return result.changes;
  }

  async reportMessage(messageId: string, reporterId: string, reason: string): Promise<string> {
    const id = uuidv4();
    await db.run(
      `INSERT INTO message_reports (id, message_id, reporter_id, reason, status, created_at)
       VALUES (?, ?, ?, ?, 'pending', ?)`,
      [id, messageId, reporterId, reason, new Date().toISOString()]
    );
    return id;
  }

  // ==================== 宗门聊天 ====================

  async getOrCreateSectRoom(sectId: string): Promise<ChatRoom> {
    const existing = (await db.get(
      'SELECT * FROM chat_rooms WHERE sect_id = ? AND type = ?',
      [sectId, 'sect']
    )) as ChatRoom | undefined;
    if (existing) return existing;

    const id = uuidv4();
    const now = new Date().toISOString();
    const sect = (await db.get('SELECT name FROM sects WHERE id = ?', [sectId])) as { name: string } | undefined;
    await db.run(
      'INSERT INTO chat_rooms (id, type, name, sect_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, 'sect', sect ? `${sect.name}宗门频道` : '宗门频道', sectId, now, now]
    );

    return (await this.findRoomById(id))!;
  }

  // ==================== 宗门公告 ====================

  async createAnnouncement(
    sectId: string,
    authorId: string,
    title: string,
    content: string,
    pinned: number = 0,
    mentions: string[] = []
  ): Promise<SectAnnouncement> {
    const id = uuidv4();
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO sect_announcements (id, sect_id, author_id, title, content, pinned, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, sectId, authorId, title, content, pinned, now, now]
    );
    // 保存 @ 用户列表到 content 中（简单方式：在 content 后追加隐藏标识）
    // 真实场景应单独建表 sect_announcement_mentions
    return (await db.get('SELECT * FROM sect_announcements WHERE id = ?', [id])) as SectAnnouncement;
  }

  async getAnnouncements(sectId: string, limit: number = 20): Promise<(SectAnnouncement & { author_name: string; read_count: number; total_members: number })[]> {
    return (await db.all(
      `SELECT sa.*, u.nickname as author_name,
        (SELECT COUNT(*) FROM sect_announcement_reads sar WHERE sar.announcement_id = sa.id) as read_count,
        (SELECT COUNT(*) FROM sect_members sm WHERE sm.sect_id = sa.sect_id) as total_members
       FROM sect_announcements sa
       JOIN users u ON sa.author_id = u.id
       WHERE sa.sect_id = ?
       ORDER BY sa.pinned DESC, sa.created_at DESC
       LIMIT ?`,
      [sectId, limit]
    )) as any[];
  }

  async deleteAnnouncement(announcementId: string, sectId: string): Promise<boolean> {
    const result = await db.run(
      'DELETE FROM sect_announcements WHERE id = ? AND sect_id = ?',
      [announcementId, sectId]
    );
    return result.changes > 0;
  }

  async markAnnouncementRead(announcementId: string, userId: string): Promise<void> {
    const id = uuidv4();
    await db.run(
      `INSERT INTO sect_announcement_reads (id, announcement_id, user_id, read_at)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE announcement_id = announcement_id`,
      [id, announcementId, userId, new Date().toISOString()]
    );
  }

  /** 公告已读统计：读者列表 + 未读成员列表 + 计数（供宗主/长老查看） */
  async getAnnouncementReadStats(
    announcementId: string,
    sectId: string
  ): Promise<{
    announcement_id: string;
    total_members: number;
    read_count: number;
    unread_count: number;
    readers: Array<{ user_id: string; nickname: string; read_at: string }>;
    unread_members: Array<{ user_id: string; nickname: string }>;
  } | null> {
    const ann = await db.get(
      'SELECT id FROM sect_announcements WHERE id = ? AND sect_id = ?',
      [announcementId, sectId]
    );
    if (!ann) return null;

    const readers = (await db.all(
      `SELECT sar.user_id, u.nickname, sar.read_at
       FROM sect_announcement_reads sar
       JOIN users u ON sar.user_id = u.id
       WHERE sar.announcement_id = ?
       ORDER BY sar.read_at ASC`,
      [announcementId]
    )) as Array<{ user_id: string; nickname: string; read_at: string }>;

    const unreadMembers = (await db.all(
      `SELECT sm.user_id, u.nickname
       FROM sect_members sm
       JOIN users u ON sm.user_id = u.id
       WHERE sm.sect_id = ?
         AND sm.user_id NOT IN (
           SELECT user_id FROM sect_announcement_reads WHERE announcement_id = ?
         )`,
      [sectId, announcementId]
    )) as Array<{ user_id: string; nickname: string }>;

    return {
      announcement_id: announcementId,
      total_members: readers.length + unreadMembers.length,
      read_count: readers.length,
      unread_count: unreadMembers.length,
      readers,
      unread_members: unreadMembers,
    };
  }
}

export const messageRepository = new MessageRepository();