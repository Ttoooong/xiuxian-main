import { Router, NextFunction } from 'express';
import { messageRepository } from '../models/message.repository';
import { authMiddleware } from '../middleware/auth.middleware';
import { notificationRepository } from '../models/notification.repository';
import { withTransaction } from '../models/database';
import { validate, createPrivateRoomSchema, sendMessageSchema, createAnnouncementSchema } from '../validators';
import { v4 as uuidv4 } from 'uuid';
import { sectRepository } from '../models/sect.repository';
import { friendshipRepository } from '../models/friendship.repository';
import { userRepository } from '../models/user.repository';
import { sensitiveWordFilter } from '../utils/sensitive-filter';
import { wsBroadcaster } from '../ws/ws-broadcaster';
import { logger } from '../utils/logger';

const router = Router();
router.use(authMiddleware);

// ==================== 私聊 ====================

router.get('/rooms', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const rooms = await messageRepository.getUserRooms(userId);
    res.json({ code: 0, message: 'success', data: rooms, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

router.post('/rooms/private', validate(createPrivateRoomSchema), async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { friend_id } = req.body;

    const friendship = await friendshipRepository.findFriendship(userId, friend_id);
    if (!friendship || friendship.status !== 'accepted') {
      return res.status(403).json({ code: 403, message: '只能与好友聊天', timestamp: Date.now() });
    }

    const room = await messageRepository.getOrCreatePrivateRoom(userId, friend_id);
    res.json({ code: 0, message: 'success', data: room, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

router.get('/rooms/:roomId/messages', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const roomId = req.params.roomId;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 100);
    const before = req.query.before as string | undefined;

    if (!(await messageRepository.isRoomMember(roomId, userId))) {
      return res.status(403).json({ code: 403, message: '无权访问', timestamp: Date.now() });
    }

    const messages = await messageRepository.getRoomMessages(roomId, limit, before);
    await messageRepository.markRoomRead(roomId, userId);

    // 附加 reactions
    const msgIds = messages.map(m => m.id);
    const reactionsMap = await messageRepository.getReactionsForMessages(msgIds);
    const enriched = messages.reverse().map(m => ({
      ...m,
      reactions: reactionsMap[m.id] || [],
    }));

    res.json({ code: 0, message: 'success', data: enriched, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

router.post('/rooms/:roomId/messages', validate(sendMessageSchema), async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const roomId = req.params.roomId;
    const { content, type, client_msg_id, reply_to_message_id, media_url, media_meta } = req.body as {
      content: string; type?: string;
      client_msg_id?: string; reply_to_message_id?: string;
      media_url?: string; media_meta?: any;
    };

    if (!(await messageRepository.isRoomMember(roomId, userId))) {
      return res.status(403).json({ code: 403, message: '无权发送', timestamp: Date.now() });
    }

    // 黑名单校验（私聊）
    const room = await messageRepository.findRoomById(roomId);
    if (room && room.type === 'private') {
      const otherMembers = await messageRepository.getOtherRoomMembers(roomId, userId);
      for (const memberId of otherMembers) {
        if (await friendshipRepository.isBlocked(userId, memberId)) {
          return res.status(403).json({ code: 403, code_name: 'BLOCKED', message: '你已被对方屏蔽', timestamp: Date.now() });
        }
      }
    }

    const filtered = sensitiveWordFilter.filter(content.trim());
    const message = await messageRepository.sendMessage(
      roomId,
      userId,
      filtered,
      type || 'text',
      {
        clientMsgId: client_msg_id,
        replyToMessageId: reply_to_message_id,
        mediaUrl: media_url,
        mediaMeta: media_meta,
      },
    );

    // 离线通知（私聊）
    try {
      if (room && room.type === 'private') {
        const members = await messageRepository.getOtherRoomMembers(roomId, userId);
        const senderNickname = await userRepository.getNickname(userId);
        for (const memberId of members) {
          await notificationRepository.create(
            memberId,
            'chat_message',
            `${senderNickname || '好友'}发来消息`,
            filtered.substring(0, 50),
          );
        }
      }
    } catch (notifErr) {
      // 通知失败不影响消息发送
      logger.warn('notification create failed', { error: (notifErr as Error).message });
    }

    res.json({ code: 0, message: 'success', data: message, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// ==================== 块2 新增：撤回 / 编辑 / 反应 / 搜索 / 未读 / 删除 / 举报 / 同步 ====================

// 撤回
router.post('/messages/:messageId/recall', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const result = await messageRepository.recallMessage(req.params.messageId, userId);
    if (!result.ok) {
      return res.status(400).json({ code: 400, message: result.reason, timestamp: Date.now() });
    }
    logger.info(`REST message recalled: id=${req.params.messageId} user=${userId}`);
    // 实时广播
    if (result.message) {
      wsBroadcaster.toRoom(result.message.room_id, 'message_recalled', {
        messageId: result.message.id,
        roomId: result.message.room_id,
        message: result.message,
      });
    }
    res.json({ code: 0, message: 'success', data: result.message, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 编辑
router.put('/messages/:messageId', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { content } = req.body as { content: string };
    if (!content || !content.trim()) {
      return res.status(400).json({ code: 400, message: '内容不能为空', timestamp: Date.now() });
    }
    const filtered = sensitiveWordFilter.filter(content.trim());
    const result = await messageRepository.editMessage(req.params.messageId, userId, filtered);
    if (!result.ok) {
      return res.status(400).json({ code: 400, message: result.reason, timestamp: Date.now() });
    }
    if (result.message) {
      wsBroadcaster.toRoom(result.message.room_id, 'message_updated', {
        messageId: result.message.id,
        roomId: result.message.room_id,
        message: result.message,
      });
    }
    res.json({ code: 0, message: 'success', data: result.message, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 搜索消息
router.get('/search', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const keyword = (req.query.q as string || '').trim();
    const roomId = req.query.roomId as string | undefined;
    if (!keyword) {
      return res.json({ code: 0, message: 'success', data: [], timestamp: Date.now() });
    }
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const messages = await messageRepository.searchMessages(userId, keyword, { roomId, limit, offset });
    res.json({ code: 0, message: 'success', data: messages, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 总未读数
router.get('/unread-count', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const total = await messageRepository.getTotalUnreadCount(userId);
    const byRoom = await messageRepository.getUnreadCountByRoom(userId);
    res.json({ code: 0, message: 'success', data: { total, by_room: byRoom }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 批量删除
router.delete('/messages', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { ids } = req.body as { ids: string[] };
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ code: 400, message: 'ids is required', timestamp: Date.now() });
    }
    const deleted = await messageRepository.deleteMessages(ids, userId);
    res.json({ code: 0, message: 'success', data: { deleted }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 举报
router.post('/messages/:messageId/report', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { reason } = req.body as { reason: string };
    if (!reason || reason.length > 500) {
      return res.status(400).json({ code: 400, message: '举报原因不合法', timestamp: Date.now() });
    }
    const reportId = await messageRepository.reportMessage(req.params.messageId, userId, reason);
    logger.info(`Message reported: msg=${req.params.messageId} reporter=${userId} reason=${reason}`);
    res.json({ code: 0, message: 'success', data: { report_id: reportId }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 同步：返回所有房间及最新消息（用于多端启动）
router.post('/sync', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const rooms = await messageRepository.getUserRoomsBasic(userId);

    const roomData: any[] = [];
    for (const r of rooms) {
      const messages = await messageRepository.getRoomMessages(r.id, 20);
      const unread = await messageRepository.getUnreadCount(r.id, userId);
      const msgIds = messages.map(m => m.id);
      const reactionsMap = await messageRepository.getReactionsForMessages(msgIds);
      roomData.push({
        room_id: r.id,
        type: r.type,
        messages: messages.reverse().map(m => ({ ...m, reactions: reactionsMap[m.id] || [] })),
        unread_count: unread,
      });
    }

    res.json({ code: 0, message: 'success', data: { rooms: roomData }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 拉取离线消息
router.get('/offline', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const offline = await messageRepository.listOfflineMessages(userId, 50);
    await messageRepository.markOfflineMessagesRead(userId);
    res.json({ code: 0, message: 'success', data: offline, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// ==================== 宗门聊天 ====================

router.get('/sect/:sectId/room', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const sectId = req.params.sectId;

    const member = await sectRepository.getMember(sectId, userId);
    if (!member) {
      return res.status(403).json({ code: 403, message: '非宗门成员', timestamp: Date.now() });
    }

    const room = await withTransaction(async (tx) => {
      const r = await messageRepository.getOrCreateSectRoom(sectId);

      const existingMember = (await tx.get(
        'SELECT id FROM chat_room_members WHERE room_id = ? AND user_id = ?',
        [r.id, userId]
      ));
      if (!existingMember) {
        await tx.run(
          'INSERT INTO chat_room_members (id, room_id, user_id, created_at) VALUES (?, ?, ?, ?)',
          [uuidv4(), r.id, userId, new Date().toISOString()]
        );
      }
      return r;
    });

    res.json({ code: 0, message: 'success', data: room, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 宗门房间在线成员
router.get('/sect/:sectId/room/online-members', async (req, res, next: NextFunction) => {
  try {
    const sectId = req.params.sectId;
    const userId = req.userId!;
    const member = await sectRepository.getMember(sectId, userId);
    if (!member) {
      return res.status(403).json({ code: 403, message: '非宗门成员', timestamp: Date.now() });
    }
    const room = await messageRepository.getOrCreateSectRoom(sectId);
    const ids = await messageRepository.getRoomMembers(room.id);
    res.json({ code: 0, message: 'success', data: { room_id: room.id, member_ids: ids }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// ==================== 宗门公告 ====================

router.get('/sect/:sectId/announcements', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const sectId = req.params.sectId;
    const userSect = await sectRepository.getUserSect(userId);
    if (!userSect || userSect.sect.id !== sectId) {
      res.status(403).json({ code: 403, message: '您不是该宗门成员', timestamp: Date.now() });
      return;
    }
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 50);
    const announcements = await messageRepository.getAnnouncements(sectId, limit);
    res.json({ code: 0, message: 'success', data: announcements, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

router.post('/sect/:sectId/announcements', validate(createAnnouncementSchema), async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const sectId = req.params.sectId;
    const { title, content, pinned } = req.body;

    const member = await sectRepository.getMember(sectId, userId);
    if (!member || (member.role !== 'leader' && member.role !== 'elder')) {
      return res.status(403).json({ code: 403, message: '仅宗主或长老可发布公告', timestamp: Date.now() });
    }

    const announcement = await messageRepository.createAnnouncement(sectId, userId, title, content, pinned ? 1 : 0);

    const members = await sectRepository.listMemberIds(sectId, userId);
    const sectName = await sectRepository.getName(sectId);
    for (const memberId of members) {
      await notificationRepository.create(memberId, 'sect_announcement', `${sectName || '宗门'}新公告`, title);
      wsBroadcaster.toUser(memberId, 'notification', {
        type: 'sect_announcement',
        announcement_id: announcement.id,
        sect_id: sectId,
        title,
        preview: content.substring(0, 100),
      }, { topic: `user:${memberId}`, persist: false });
    }

    res.json({ code: 0, message: 'success', data: announcement, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

router.delete('/sect/:sectId/announcements/:announcementId', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { sectId, announcementId } = req.params;

    const member = await sectRepository.getMember(sectId, userId);
    if (!member || (member.role !== 'leader' && member.role !== 'elder')) {
      return res.status(403).json({ code: 403, message: '无权删除', timestamp: Date.now() });
    }

    const deleted = await messageRepository.deleteAnnouncement(announcementId, sectId);
    if (!deleted) {
      return res.status(404).json({ code: 404, message: '公告不存在', timestamp: Date.now() });
    }

    res.json({ code: 0, message: 'success', timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

router.post('/sect/:sectId/announcements/:announcementId/read', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    await messageRepository.markAnnouncementRead(req.params.announcementId, userId);
    res.json({ code: 0, message: 'success', timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 公告已读统计（仅宗主/长老可查看）
router.get('/sect/:sectId/announcements/:announcementId/read-stats', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { sectId, announcementId } = req.params;
    const member = await sectRepository.getMember(sectId, userId);
    if (!member || (member.role !== 'leader' && member.role !== 'elder')) {
      return res.status(403).json({ code: 403, message: '仅宗主或长老可查看已读统计', timestamp: Date.now() });
    }
    const stats = await messageRepository.getAnnouncementReadStats(announcementId, sectId);
    if (!stats) {
      return res.status(404).json({ code: 404, message: '公告不存在', timestamp: Date.now() });
    }
    res.json({ code: 0, message: 'success', data: stats, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

export default router;