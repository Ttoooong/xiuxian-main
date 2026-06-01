import { Router } from 'express';
import { messageRepository } from '../models/message.repository';
import { authMiddleware } from '../middleware/auth.middleware';
import { notificationRepository } from '../models/notification.repository';
import db from '../models/database';

const router = Router();
router.use(authMiddleware);

// ==================== 私聊 ====================

// 获取聊天会话列表
router.get('/rooms', (req, res) => {
  const userId = req.userId!;
  const rooms = messageRepository.getUserRooms(userId);

  // 补充 unread_count
  const roomsWithUnread = rooms.map(room => ({
    ...room,
    unread_count: messageRepository.getUnreadCount(room.id, userId),
  }));

  res.json({ code: 0, message: 'success', data: roomsWithUnread, timestamp: Date.now() });
});

// 获取或创建私聊会话
router.post('/rooms/private', (req, res) => {
  const userId = req.userId!;
  const { friend_id } = req.body;

  if (!friend_id) {
    return res.json({ code: 400, message: '缺少 friend_id', timestamp: Date.now() });
  }

  // 验证好友关系
  const friendship = db.prepare(
    "SELECT id FROM friendships WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = 'accepted'"
  ).get(userId, friend_id, friend_id, userId);

  if (!friendship) {
    return res.json({ code: 403, message: '只能与好友聊天', timestamp: Date.now() });
  }

  const room = messageRepository.getOrCreatePrivateRoom(userId, friend_id);
  res.json({ code: 0, message: 'success', data: room, timestamp: Date.now() });
});

// 获取会话消息
router.get('/rooms/:roomId/messages', (req, res) => {
  const userId = req.userId!;
  const roomId = req.params.roomId;
  const limit = parseInt(req.query.limit as string) || 50;
  const before = req.query.before as string | undefined;

  if (!messageRepository.isRoomMember(roomId, userId)) {
    return res.json({ code: 403, message: '无权访问', timestamp: Date.now() });
  }

  const messages = messageRepository.getRoomMessages(roomId, limit, before);
  messageRepository.markRoomRead(roomId, userId);

  res.json({ code: 0, message: 'success', data: messages.reverse(), timestamp: Date.now() });
});

// 发送消息
router.post('/rooms/:roomId/messages', (req, res) => {
  const userId = req.userId!;
  const roomId = req.params.roomId;
  const { content, type } = req.body;

  if (!content || content.trim().length === 0) {
    return res.json({ code: 400, message: '消息不能为空', timestamp: Date.now() });
  }

  if (!messageRepository.isRoomMember(roomId, userId)) {
    return res.json({ code: 403, message: '无权发送', timestamp: Date.now() });
  }

  const message = messageRepository.sendMessage(roomId, userId, content.trim(), type || 'text');

  // 通知对方
  const room = messageRepository.findRoomById(roomId);
  if (room && room.type === 'private') {
    const members = db.prepare('SELECT user_id FROM chat_room_members WHERE room_id = ? AND user_id != ?')
      .all(roomId, userId) as { user_id: string }[];
    const sender = db.prepare('SELECT nickname FROM users WHERE id = ?').get(userId) as { nickname: string } | undefined;
    for (const m of members) {
      notificationRepository.create(m.user_id, 'chat_message', `${sender?.nickname || '好友'}发来消息`, content.trim().substring(0, 50));
    }
  }

  res.json({ code: 0, message: 'success', data: message, timestamp: Date.now() });
});

// ==================== 宗门聊天 ====================

// 获取宗门聊天频道
router.get('/sect/:sectId/room', (req, res) => {
  const userId = req.userId!;
  const sectId = req.params.sectId;

  // 验证宗门成员
  const member = db.prepare('SELECT id FROM sect_members WHERE sect_id = ? AND user_id = ?')
    .get(sectId, userId);
  if (!member) {
    return res.json({ code: 403, message: '非宗门成员', timestamp: Date.now() });
  }

  const room = messageRepository.getOrCreateSectRoom(sectId);

  // 确保用户是频道成员
  const existingMember = db.prepare('SELECT id FROM chat_room_members WHERE room_id = ? AND user_id = ?')
    .get(room.id, userId);
  if (!existingMember) {
    db.prepare('INSERT INTO chat_room_members (id, room_id, user_id, created_at) VALUES (?, ?, ?, ?)')
      .run(require('uuid').v4(), room.id, userId, new Date().toISOString());
  }

  res.json({ code: 0, message: 'success', data: room, timestamp: Date.now() });
});

// ==================== 宗门公告 ====================

// 获取宗门公告
router.get('/sect/:sectId/announcements', (req, res) => {
  const sectId = req.params.sectId;
  const limit = parseInt(req.query.limit as string) || 20;
  const announcements = messageRepository.getAnnouncements(sectId, limit);
  res.json({ code: 0, message: 'success', data: announcements, timestamp: Date.now() });
});

// 发布宗门公告（仅宗主/长老）
router.post('/sect/:sectId/announcements', (req, res) => {
  const userId = req.userId!;
  const sectId = req.params.sectId;
  const { title, content, pinned } = req.body;

  if (!title || !content) {
    return res.json({ code: 400, message: '标题和内容不能为空', timestamp: Date.now() });
  }

  // 验证权限
  const member = db.prepare('SELECT role FROM sect_members WHERE sect_id = ? AND user_id = ?')
    .get(sectId, userId) as { role: string } | undefined;
  if (!member || (member.role !== 'leader' && member.role !== 'elder')) {
    return res.json({ code: 403, message: '仅宗主或长老可发布公告', timestamp: Date.now() });
  }

  const announcement = messageRepository.createAnnouncement(sectId, userId, title, content, pinned ? 1 : 0);

  // 通知所有宗门成员
  const members = db.prepare('SELECT user_id FROM sect_members WHERE sect_id = ? AND user_id != ?')
    .all(sectId, userId) as { user_id: string }[];
  const sect = db.prepare('SELECT name FROM sects WHERE id = ?').get(sectId) as { name: string } | undefined;
  for (const m of members) {
    notificationRepository.create(m.user_id, 'sect_announcement', `${sect?.name || '宗门'}新公告`, title);
  }

  res.json({ code: 0, message: 'success', data: announcement, timestamp: Date.now() });
});

// 删除宗门公告
router.delete('/sect/:sectId/announcements/:announcementId', (req, res) => {
  const userId = req.userId!;
  const { sectId, announcementId } = req.params;

  const member = db.prepare('SELECT role FROM sect_members WHERE sect_id = ? AND user_id = ?')
    .get(sectId, userId) as { role: string } | undefined;
  if (!member || (member.role !== 'leader' && member.role !== 'elder')) {
    return res.json({ code: 403, message: '无权删除', timestamp: Date.now() });
  }

  const deleted = messageRepository.deleteAnnouncement(announcementId, sectId);
  if (!deleted) {
    return res.json({ code: 404, message: '公告不存在', timestamp: Date.now() });
  }

  res.json({ code: 0, message: 'success', timestamp: Date.now() });
});

export default router;
