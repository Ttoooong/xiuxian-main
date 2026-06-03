import { Router, NextFunction } from 'express';
import { messageRepository } from '../models/message.repository';
import { authMiddleware } from '../middleware/auth.middleware';
import { notificationRepository } from '../models/notification.repository';
import db, { withTransactionSync } from '../models/database';
import { validate, createPrivateRoomSchema, sendMessageSchema, createAnnouncementSchema } from '../validators';

const router = Router();
router.use(authMiddleware);

// ==================== 私聊 ====================

// 获取聊天会话列表
router.get('/rooms', (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const rooms = messageRepository.getUserRooms(userId);

    res.json({ code: 0, message: 'success', data: rooms, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 获取或创建私聊会话
router.post('/rooms/private', validate(createPrivateRoomSchema), (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { friend_id } = req.body;

    // 验证好友关系
    const friendship = db.prepare(
      "SELECT id FROM friendships WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = 'accepted'"
    ).get(userId, friend_id, friend_id, userId);

    if (!friendship) {
      return res.status(403).json({ code: 403, message: '只能与好友聊天', timestamp: Date.now() });
    }

    const room = messageRepository.getOrCreatePrivateRoom(userId, friend_id);
    res.json({ code: 0, message: 'success', data: room, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 获取会话消息
router.get('/rooms/:roomId/messages', (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const roomId = req.params.roomId;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 100);
    const before = req.query.before as string | undefined;

    if (!messageRepository.isRoomMember(roomId, userId)) {
      return res.status(403).json({ code: 403, message: '无权访问', timestamp: Date.now() });
    }

    const messages = messageRepository.getRoomMessages(roomId, limit, before);
    messageRepository.markRoomRead(roomId, userId);

    res.json({ code: 0, message: 'success', data: messages.reverse(), timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 发送消息
router.post('/rooms/:roomId/messages', validate(sendMessageSchema), (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const roomId = req.params.roomId;
    const { content, type } = req.body;

    if (!messageRepository.isRoomMember(roomId, userId)) {
      return res.status(403).json({ code: 403, message: '无权发送', timestamp: Date.now() });
    }

    const message = messageRepository.sendMessage(roomId, userId, content.trim(), type || 'text');

    // 通知对方（失败不影响消息发送结果）
    try {
      const room = messageRepository.findRoomById(roomId);
      if (room && room.type === 'private') {
        const members = db.prepare('SELECT user_id FROM chat_room_members WHERE room_id = ? AND user_id != ?')
          .all(roomId, userId) as { user_id: string }[];
        const sender = db.prepare('SELECT nickname FROM users WHERE id = ?').get(userId) as { nickname: string } | undefined;
        for (const m of members) {
          notificationRepository.create(m.user_id, 'chat_message', `${sender?.nickname || '好友'}发来消息`, content.trim().substring(0, 50));
        }
      }
    } catch (notifErr) {
      // 通知失败不影响消息发送
    }

    res.json({ code: 0, message: 'success', data: message, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// ==================== 宗门聊天 ====================

// 获取宗门聊天频道
router.get('/sect/:sectId/room', (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const sectId = req.params.sectId;

    // 验证宗门成员
    const member = db.prepare('SELECT id FROM sect_members WHERE sect_id = ? AND user_id = ?')
      .get(sectId, userId);
    if (!member) {
      return res.status(403).json({ code: 403, message: '非宗门成员', timestamp: Date.now() });
    }

    const { withTransactionSync } = require('../models/database');
    const room = withTransactionSync(() => {
      const r = messageRepository.getOrCreateSectRoom(sectId);

      // 确保用户是频道成员
      const existingMember = db.prepare('SELECT id FROM chat_room_members WHERE room_id = ? AND user_id = ?')
        .get(r.id, userId);
      if (!existingMember) {
        db.prepare('INSERT INTO chat_room_members (id, room_id, user_id, created_at) VALUES (?, ?, ?, ?)')
          .run(require('uuid').v4(), r.id, userId, new Date().toISOString());
      }
      return r;
    });

    res.json({ code: 0, message: 'success', data: room, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// ==================== 宗门公告 ====================

// 获取宗门公告（需要是宗门成员）
router.get('/sect/:sectId/announcements', (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const sectId = req.params.sectId;
    const { sectRepository } = require('../models/sect.repository');
    const userSect = sectRepository.getUserSect(userId);
    if (!userSect || userSect.sect.id !== sectId) {
      res.status(403).json({ code: 403, message: '您不是该宗门成员', timestamp: Date.now() });
      return;
    }
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 50);
    const announcements = messageRepository.getAnnouncements(sectId, limit);
    res.json({ code: 0, message: 'success', data: announcements, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 发布宗门公告（仅宗主/长老）
router.post('/sect/:sectId/announcements', validate(createAnnouncementSchema), (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const sectId = req.params.sectId;
    const { title, content, pinned } = req.body;

    // 验证权限
    const member = db.prepare('SELECT role FROM sect_members WHERE sect_id = ? AND user_id = ?')
      .get(sectId, userId) as { role: string } | undefined;
    if (!member || (member.role !== 'leader' && member.role !== 'elder')) {
      return res.status(403).json({ code: 403, message: '仅宗主或长老可发布公告', timestamp: Date.now() });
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
  } catch (error) {
    next(error);
  }
});

// 删除宗门公告
router.delete('/sect/:sectId/announcements/:announcementId', (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { sectId, announcementId } = req.params;

    const member = db.prepare('SELECT role FROM sect_members WHERE sect_id = ? AND user_id = ?')
      .get(sectId, userId) as { role: string } | undefined;
    if (!member || (member.role !== 'leader' && member.role !== 'elder')) {
      return res.status(403).json({ code: 403, message: '无权删除', timestamp: Date.now() });
    }

    const deleted = messageRepository.deleteAnnouncement(announcementId, sectId);
    if (!deleted) {
      return res.status(404).json({ code: 404, message: '公告不存在', timestamp: Date.now() });
    }

    res.json({ code: 0, message: 'success', timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

export default router;
