/**
 * 聊天 WebSocket 服务（块2 增强版）
 *
 * 主要能力：
 * - JWT 认证、token 黑名单校验
 * - 速率限制、心跳、payload 大小限制
 * - chat_message / typing / read_receipt / join_room / leave_room
 * - 消息撤回 / 编辑（2 分钟内）
 * - 消息反应（reaction）
 * - 富媒体消息（image / voice / video / file / location / card）
 * - @-mention 解析 + 提醒
 * - 黑名单校验
 * - 在线状态广播（presence）
 * - 离线消息队列（持久化 + 重连拉取）
 * - 多端同步（last_sync_message_id）
 * - 勿扰时段静默（来自 ws-broadcaster）
 *
 * 不变的约束：
 * - maxPayload: 64KB
 * - 心跳 30s
 * - 速率限制 60/min
 */

import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { Server } from 'http';
import { authService } from '../services/auth.service';
import { tokenBlacklistRepository } from '../models/token-blacklist.repository';
import { messageRepository, Message } from '../models/message.repository';
import { userRepository } from '../models/user.repository';
import { logger } from '../utils/logger';
import { URL } from 'url';
import jwt from 'jsonwebtoken';
import { friendshipRepository } from '../models/friendship.repository';
import { presenceService } from '../services/presence.service';
import { sensitiveWordFilter } from '../utils/sensitive-filter';
import { parseMentions } from '../utils/mention-parser';
import { sectMuteService } from '../services/sect-mute.service';
import { setWsRouter, WsRouter, WsBroadcastEnvelope, WsEvent } from './ws-broadcaster';
import { wsBroadcaster } from './ws-broadcaster';
import { auditService } from '../services/audit.service';

// ==================== Types ====================

interface AuthenticatedSocket extends WebSocket {
  userId: string;
  isAlive: boolean;
  connectedAt: string;
}

interface WSMessage {
  type:
    | 'chat_message'
    | 'typing'
    | 'read_receipt'
    | 'ping'
    | 'join_room'
    | 'leave_room'
    | 'recall_message'
    | 'edit_message'
    | 'add_reaction'
    | 'remove_reaction'
    | 'sync_request'
    | 'fetch_offline';
  roomId?: string;
  content?: string;
  messageType?: string;
  messageId?: string;
  clientMsgId?: string;
  replyToMessageId?: string;
  emoji?: string;
  lastSyncMessageId?: string;
  mediaUrl?: string;
  mediaMeta?: any;
  // T1.3: 多端同步 — 客户端传递它缓存的 last_modified_at 用于 server-wins 冲突检测
  lastModifiedAt?: string;
}

interface OnlineUser {
  userId: string;
  nickname: string;
  avatar: string | null;
  connectedAt: string;
}

// ==================== State ====================

const roomMembers = new Map<string, Set<AuthenticatedSocket>>();
const userSockets = new Map<string, Set<AuthenticatedSocket>>();
const socketRooms = new Map<AuthenticatedSocket, Set<string>>();

const rateLimitMap = new Map<AuthenticatedSocket, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 60;
const RATE_LIMIT_WINDOW = 60_000;

function checkRateLimit(socket: AuthenticatedSocket): boolean {
  const now = Date.now();
  let entry = rateLimitMap.get(socket);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_LIMIT_WINDOW };
    rateLimitMap.set(socket, entry);
  }
  entry.count++;
  return entry.count <= RATE_LIMIT_MAX;
}

function cleanupRateLimit(socket: AuthenticatedSocket): void {
  rateLimitMap.delete(socket);
}

// 心跳超时（90s 无心跳视为离线）
const HEARTBEAT_TIMEOUT_MS = 90_000;
const lastPongAt = new Map<AuthenticatedSocket, number>();

// ==================== Helpers ====================

function addSocketToRoom(socket: AuthenticatedSocket, roomId: string): void {
  let room = roomMembers.get(roomId);
  if (!room) {
    room = new Set();
    roomMembers.set(roomId, room);
  }
  room.add(socket);

  let rooms = socketRooms.get(socket);
  if (!rooms) {
    rooms = new Set();
    socketRooms.set(socket, rooms);
  }
  rooms.add(roomId);
}

function removeSocketFromRoom(socket: AuthenticatedSocket, roomId: string): void {
  const room = roomMembers.get(roomId);
  if (room) {
    room.delete(socket);
    if (room.size === 0) {
      roomMembers.delete(roomId);
    }
  }

  const rooms = socketRooms.get(socket);
  if (rooms) {
    rooms.delete(roomId);
  }
}

function removeSocketFromAllRooms(socket: AuthenticatedSocket): void {
  const rooms = socketRooms.get(socket);
  if (rooms) {
    for (const roomId of rooms) {
      const room = roomMembers.get(roomId);
      if (room) {
        room.delete(socket);
        if (room.size === 0) {
          roomMembers.delete(roomId);
        }
      }
    }
    socketRooms.delete(socket);
  }
}

function registerUserSocket(userId: string, socket: AuthenticatedSocket): void {
  let sockets = userSockets.get(userId);
  if (!sockets) {
    sockets = new Set();
    userSockets.set(userId, sockets);
  }
  sockets.add(socket);
}

function unregisterUserSocket(userId: string, socket: AuthenticatedSocket): void {
  const sockets = userSockets.get(userId);
  if (sockets) {
    sockets.delete(socket);
    if (sockets.size === 0) {
      userSockets.delete(userId);
    }
  }
}

function sendTo(socket: WebSocket, data: object): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(data));
  }
}

function broadcastToRoom(roomId: string, data: object, exclude?: AuthenticatedSocket): void {
  const room = roomMembers.get(roomId);
  if (!room) return;

  const payload = JSON.stringify(data);
  for (const socket of room) {
    if (socket !== exclude && socket.readyState === WebSocket.OPEN) {
      socket.send(payload);
    }
  }
}

function getOnlineUsersInRoom(roomId: string): string[] {
  const room = roomMembers.get(roomId);
  if (!room) return [];

  const userIds = new Set<string>();
  for (const socket of room) {
    userIds.add(socket.userId);
  }
  return Array.from(userIds);
}

async function buildOnlineUser(userId: string): Promise<OnlineUser | null> {
  const user = await userRepository.findById(userId);
  if (!user) return null;
  return {
    userId: user.id,
    nickname: user.nickname || user.username,
    avatar: user.avatar,
    connectedAt: new Date().toISOString(),
  };
}

function broadcastPresence(userId: string, online: boolean): void {
  // 仅推送给同房间成员和好友（避免全量广播）
  const envelope: WsBroadcastEnvelope = {
    event: 'presence' as WsEvent,
    data: { user_id: userId, online },
    ts: new Date().toISOString(),
  };

  const json = JSON.stringify(envelope);
  const targets = new Set<string>();

  // 1. 收集同房间成员
  for (const [, rooms] of socketRooms) {
    for (const roomId of rooms) {
      const room = roomMembers.get(roomId);
      if (room) {
        for (const s of room) {
          if (s.userId !== userId) targets.add(s.userId);
        }
      }
    }
  }

  // 2. 异步收集好友（fire-and-forget）
  (async () => {
    try {
      const friends = await friendshipRepository.getFriends(userId);
      for (const f of friends) {
        const fid = f.user_id === userId ? f.friend_id : f.user_id;
        targets.add(fid);
      }
    } catch {
      // best-effort
    }

    for (const targetId of targets) {
      const sockets = userSockets.get(targetId);
      if (sockets) {
        for (const s of sockets) {
          if (s.readyState === WebSocket.OPEN) {
            s.send(json);
          }
        }
      }
    }
  })();

  // 3. 给用户自身也推一份
  const userSocketSet = userSockets.get(userId);
  if (userSocketSet) {
    for (const s of userSocketSet) {
      if (s.readyState === WebSocket.OPEN) {
        s.send(json);
      }
    }
  }
}

/**
 * 黑名单校验：私聊场景下，sender 是否被 receiver 拉黑
 */
async function isBlockedByAnyRoomMember(roomId: string, senderId: string): Promise<boolean> {
  const room = await messageRepository.findRoomById(roomId);
  if (!room || room.type !== 'private') return false;

  const otherMembers = await messageRepository.getOtherRoomMembers(roomId, senderId);
  for (const memberId of otherMembers) {
    if (await friendshipRepository.isBlocked(senderId, memberId)) {
      return true;
    }
  }
  return false;
}

/**
 * 检测 sender 在宗门房间内是否被禁言
 */
async function getSectForRoom(roomId: string): Promise<string | null> {
  const room = await messageRepository.findRoomById(roomId);
  return room?.sect_id ?? null;
}

// ==================== 路由器实现（注入到 ws-broadcaster） ====================

const _router: WsRouter = {
  sendToUser(userId: string, payload: WsBroadcastEnvelope): number {
    const sockets = userSockets.get(userId);
    if (!sockets || sockets.size === 0) return 0;
    const json = JSON.stringify(payload);
    let count = 0;
    for (const s of sockets) {
      if (s.readyState === WebSocket.OPEN) {
        s.send(json);
        count++;
      }
    }
    return count;
  },
  sendToRoom(roomId: string, payload: WsBroadcastEnvelope, excludeUserId?: string): number {
    const room = roomMembers.get(roomId);
    if (!room) return 0;
    const json = JSON.stringify(payload);
    let count = 0;
    for (const s of room) {
      if (excludeUserId && s.userId === excludeUserId) continue;
      if (s.readyState === WebSocket.OPEN) {
        s.send(json);
        count++;
      }
    }
    return count;
  },
  sendToTopic(topic: string, payload: WsBroadcastEnvelope): number {
    const json = JSON.stringify(payload);
    let count = 0;
    if (topic === '*') {
      for (const sockets of userSockets.values()) {
        for (const s of sockets) {
          if (s.readyState === WebSocket.OPEN) {
            s.send(json);
            count++;
          }
        }
      }
      return count;
    }
    // room:xxx
    if (topic.startsWith('room:')) {
      const roomId = topic.substring(5);
      const room = roomMembers.get(roomId);
      if (room) {
        for (const s of room) {
          if (s.readyState === WebSocket.OPEN) {
            s.send(json);
            count++;
          }
        }
      }
    }
    // user:xxx
    if (topic.startsWith('user:')) {
      const uid = topic.substring(5);
      const sockets = userSockets.get(uid);
      if (sockets) {
        for (const s of sockets) {
          if (s.readyState === WebSocket.OPEN) {
            s.send(json);
            count++;
          }
        }
      }
    }
    return count;
  },
  getOnlineUserIds(): string[] {
    return Array.from(userSockets.keys());
  },
  isOnline(userId: string): boolean {
    const sockets = userSockets.get(userId);
    if (!sockets) return false;
    for (const s of sockets) {
      if (s.readyState === WebSocket.OPEN) return true;
    }
    return false;
  },
};

// 在模块加载时注入到 broadcaster
setWsRouter(_router);

// ==================== Message Handlers ====================

async function handleChatMessage(socket: AuthenticatedSocket, msg: WSMessage): Promise<void> {
  const { roomId, content, messageType, clientMsgId, replyToMessageId, mediaUrl, mediaMeta } = msg;

  if (!roomId || !content || !content.trim()) {
    sendTo(socket, { type: 'error', message: 'roomId and content are required' });
    return;
  }

  if (content.length > 5000) {
    sendTo(socket, { type: 'error', message: '消息内容最多5000个字符' });
    return;
  }

  const allowedTypes = ['text', 'image', 'voice', 'video', 'file', 'location', 'card'];
  if (messageType && !allowedTypes.includes(messageType)) {
    sendTo(socket, { type: 'error', message: 'Invalid message type' });
    return;
  }

  // 校验 room 成员
  const isMember = await messageRepository.isRoomMember(roomId, socket.userId);
  if (!isMember) {
    sendTo(socket, { type: 'error', message: 'Not a member of this room' });
    return;
  }

  // 黑名单校验
  if (await isBlockedByAnyRoomMember(roomId, socket.userId)) {
    sendTo(socket, { type: 'error', code: 'BLOCKED', message: '你已被对方屏蔽，无法发送消息' });
    return;
  }

  // 宗门禁言校验
  const sectId = await getSectForRoom(roomId);
  if (sectId && (await sectMuteService.isMuted(sectId, socket.userId))) {
    sendTo(socket, { type: 'error', code: 'MUTED', message: '你已被禁言，无法在宗门频道发言' });
    return;
  }

  // 敏感词过滤
  const filteredContent = sensitiveWordFilter.filter(content.trim());

  const savedMessage = await messageRepository.sendMessage(
    roomId,
    socket.userId,
    filteredContent,
    messageType || 'text',
    { clientMsgId, replyToMessageId, mediaUrl, mediaMeta },
  );

  const sender = await userRepository.findById(socket.userId);

  // @-mention 解析
  const mentionedUsernames = parseMentions(filteredContent);
  const mentionedUserIds: string[] = [];
  if (mentionedUsernames.length > 0) {
    const users = await userRepository.findIdsByUsernames(mentionedUsernames);
    mentionedUserIds.push(...users.map(u => u.id));
  }

  // 构造广播消息
  const broadcastPayload = {
    type: 'new_message',
    roomId,
    message: {
      ...savedMessage,
      sender_name: sender?.nickname || sender?.username || 'unknown',
      sender_avatar: sender?.avatar || null,
      mentions: mentionedUserIds,
    },
    clientMsgId,
  };

  broadcastToRoom(roomId, broadcastPayload);

  // 给 sender 发 ack（用于客户端去重）
  sendTo(socket, {
    type: 'message_ack',
    clientMsgId,
    messageId: savedMessage.id,
    serverTs: savedMessage.created_at,
    roomId,
  });

  // @ 提醒：通过 DND 感知的广播器推送给被 @ 用户
  if (mentionedUserIds.length > 0) {
    for (const uid of mentionedUserIds) {
      if (uid === socket.userId) continue;
      const dndResult = await wsBroadcaster.toUserWithDnd(uid, 'notification', {
        type: 'mention',
        room_id: roomId,
        message_id: savedMessage.id,
        sender_id: socket.userId,
        sender_name: sender?.nickname || sender?.username,
        preview: filteredContent.substring(0, 80),
      }, { topic: `user:${uid}`, persist: false, skipPush: true });
      if (dndResult.dnd) {
        logger.info(`Notification suppressed: dnd user=${uid} type=mention`);
      }
    }
  }

  // 私聊离线通知（含 DND 检查）
  const room = await messageRepository.findRoomById(roomId);
  if (room && room.type === 'private') {
    const otherMembers = await messageRepository.getOtherRoomMembers(roomId, socket.userId);

    for (const memberId of otherMembers) {
      const recipientSockets = userSockets.get(memberId);
      if (recipientSockets) {
        for (const s of recipientSockets) {
          const rooms = socketRooms.get(s);
          if (!rooms || !rooms.has(roomId)) {
            // DND 检查：勿扰时段不推送 room_notification（避免 toast）
            if (await wsBroadcaster.isInDnd(memberId)) {
              logger.info(`Notification suppressed: dnd user=${memberId} type=room_notification`);
              continue;
            }
            sendTo(s, {
              type: 'room_notification',
              roomId,
              preview: filteredContent.substring(0, 50),
              sender_name: sender?.nickname || sender?.username || 'unknown',
            });
          }
        }
      }
    }
  }
}

async function handleTyping(socket: AuthenticatedSocket, msg: WSMessage): Promise<void> {
  const { roomId } = msg;
  if (!roomId) return;

  const isMember = await messageRepository.isRoomMember(roomId, socket.userId);
  if (!isMember) return;

  const sender = await userRepository.findById(socket.userId);
  broadcastToRoom(roomId, {
    type: 'typing',
    roomId,
    userId: socket.userId,
    nickname: sender?.nickname || sender?.username || 'unknown',
  }, socket);
}

async function handleReadReceipt(socket: AuthenticatedSocket, msg: WSMessage): Promise<void> {
  const { roomId } = msg;
  if (!roomId) return;

  const isMember = await messageRepository.isRoomMember(roomId, socket.userId);
  if (!isMember) return;

  await messageRepository.markRoomRead(roomId, socket.userId);

  broadcastToRoom(roomId, {
    type: 'read_receipt',
    roomId,
    userId: socket.userId,
    readAt: new Date().toISOString(),
  }, socket);
}

async function handleJoinRoom(socket: AuthenticatedSocket, msg: WSMessage): Promise<void> {
  const { roomId } = msg;
  if (!roomId) return;

  const isMember = await messageRepository.isRoomMember(roomId, socket.userId);
  if (!isMember) {
    sendTo(socket, { type: 'error', message: 'Not a member of this room' });
    return;
  }

  addSocketToRoom(socket, roomId);

  const sender = await userRepository.findById(socket.userId);
  broadcastToRoom(roomId, {
    type: 'user_joined',
    roomId,
    userId: socket.userId,
    nickname: sender?.nickname || sender?.username || 'unknown',
  }, socket);

  const onlineUserIds = getOnlineUsersInRoom(roomId);
  sendTo(socket, {
    type: 'room_presence',
    roomId,
    onlineUsers: onlineUserIds,
  });
}

async function handleLeaveRoom(socket: AuthenticatedSocket, msg: WSMessage): Promise<void> {
  const { roomId } = msg;
  if (!roomId) return;

  const isMember = await messageRepository.isRoomMember(roomId, socket.userId);
  if (!isMember) return;

  removeSocketFromRoom(socket, roomId);

  const sender = await userRepository.findById(socket.userId);
  broadcastToRoom(roomId, {
    type: 'user_left',
    roomId,
    userId: socket.userId,
    nickname: sender?.nickname || sender?.username || 'unknown',
  });
}

async function handleRecallMessage(socket: AuthenticatedSocket, msg: WSMessage): Promise<void> {
  const { roomId, messageId } = msg;
  if (!roomId || !messageId) {
    sendTo(socket, { type: 'error', message: 'roomId and messageId are required' });
    return;
  }

  const result = await messageRepository.recallMessage(messageId, socket.userId);
  if (!result.ok) {
    sendTo(socket, { type: 'error', code: 'RECALL_FAILED', message: result.reason });
    // 审计：撤回被拒
    void auditService.record(socket.userId, 'recall_rejected', { type: 'message', id: messageId }, {
      reason: result.reason,
      room_id: roomId,
    });
    return;
  }

  // 审计：撤回成功
  void auditService.record(socket.userId, 'recall_message', { type: 'message', id: messageId }, {
    room_id: roomId,
  });

  broadcastToRoom(roomId, {
    type: 'message_recalled',
    roomId,
    messageId,
    message: result.message,
    userId: socket.userId,
  });
}

async function handleEditMessage(socket: AuthenticatedSocket, msg: WSMessage): Promise<void> {
  const { roomId, messageId, content, lastModifiedAt } = msg;
  if (!roomId || !messageId || !content) {
    sendTo(socket, { type: 'error', message: 'roomId, messageId, content are required' });
    return;
  }

  if (content.length > 5000) {
    sendTo(socket, { type: 'error', message: '消息内容最多5000个字符' });
    return;
  }

  const filtered = sensitiveWordFilter.filter(content.trim());
  const result = await messageRepository.editMessage(
    messageId,
    socket.userId,
    filtered,
    typeof lastModifiedAt === 'string' ? lastModifiedAt : null,
  );
  if (!result.ok) {
    // T1.3：server-wins 冲突 → 把服务端当前版本推回客户端
    if (result.conflict && result.message) {
      sendTo(socket, {
        type: 'message_updated',
        roomId,
        messageId,
        message: result.message,
        conflict: true,
        reason: result.reason,
      });
      return;
    }
    sendTo(socket, { type: 'error', code: 'EDIT_FAILED', message: result.reason });
    return;
  }

  broadcastToRoom(roomId, {
    type: 'message_updated',
    roomId,
    messageId,
    message: result.message,
  });
}

async function handleAddReaction(socket: AuthenticatedSocket, msg: WSMessage): Promise<void> {
  const { roomId, messageId, emoji } = msg;
  if (!roomId || !messageId || !emoji) {
    sendTo(socket, { type: 'error', message: 'roomId, messageId, emoji are required' });
    return;
  }

  if (emoji.length > 16) {
    sendTo(socket, { type: 'error', message: 'Invalid emoji' });
    return;
  }

  const isMember = await messageRepository.isRoomMember(roomId, socket.userId);
  if (!isMember) {
    sendTo(socket, { type: 'error', message: 'Not a member of this room' });
    return;
  }

  await messageRepository.addReaction(messageId, socket.userId, emoji);

  // 通知整个房间
  const reactions = await messageRepository.getReactions(messageId);
  broadcastToRoom(roomId, {
    type: 'reaction_added',
    roomId,
    messageId,
    userId: socket.userId,
    emoji,
    reactions,
  });
}

async function handleRemoveReaction(socket: AuthenticatedSocket, msg: WSMessage): Promise<void> {
  const { roomId, messageId, emoji } = msg;
  if (!roomId || !messageId || !emoji) {
    sendTo(socket, { type: 'error', message: 'roomId, messageId, emoji are required' });
    return;
  }

  const removed = await messageRepository.removeReaction(messageId, socket.userId, emoji);
  if (removed) {
    const reactions = await messageRepository.getReactions(messageId);
    broadcastToRoom(roomId, {
      type: 'reaction_removed',
      roomId,
      messageId,
      userId: socket.userId,
      emoji,
      reactions,
    });
  }
}

async function handleSyncRequest(socket: AuthenticatedSocket, msg: WSMessage): Promise<void> {
  const { lastSyncMessageId } = msg;
  // 拉取所有房间自 lastSyncMessageId 以来的新消息
  // 简化实现：返回每个房间的最新 20 条
  try {
    const rooms = await messageRepository.getUserRoomsBasic(socket.userId);

    const roomData: any[] = [];
    for (const r of rooms) {
      const messages = await messageRepository.getRoomMessages(r.id, 20);
      const unread = await messageRepository.getUnreadCount(r.id, socket.userId);
      roomData.push({
        room_id: r.id,
        type: r.type,
        messages: messages.reverse(),
        unread_count: unread,
      });
    }

    sendTo(socket, {
      type: 'sync_response',
      rooms: roomData,
      serverTs: new Date().toISOString(),
    });
  } catch (err) {
    logger.error('sync request failed', { error: (err as Error).message });
  }
}

async function handleFetchOffline(socket: AuthenticatedSocket, msg: WSMessage): Promise<void> {
  try {
    const offline = await messageRepository.listOfflineMessages(socket.userId, 50);
    sendTo(socket, {
      type: 'offline_messages',
      messages: offline,
      serverTs: new Date().toISOString(),
    });
    // 标记已读
    await messageRepository.markOfflineMessagesRead(socket.userId);
  } catch (err) {
    logger.error('fetch offline failed', { error: (err as Error).message });
  }
}

// ==================== Connection Lifecycle ====================

async function handleConnection(socket: WebSocket, req: IncomingMessage): Promise<void> {
  const url = new URL(req.url || '/', `http://${req.headers.host}`);
  const token = url.searchParams.get('token');

  if (!token) {
    sendTo(socket, { type: 'error', message: 'Missing token parameter' });
    socket.close(4001, 'Authentication required');
    return;
  }

  let decoded: { userId: string; jti?: string };
  try {
    decoded = authService.verifyToken(token);

    if (decoded.jti && (await authService.isTokenBlacklisted(decoded.jti))) {
      sendTo(socket, { type: 'error', message: 'Token has been revoked' });
      socket.close(4001, 'Token revoked');
      return;
    }

    const revokedAt = await tokenBlacklistRepository.getUserRevokedAt(decoded.userId);
    if (revokedAt) {
      try {
        const payload = jwt.decode(token) as { iat?: number } | null;
        if (payload?.iat && new Date(payload.iat * 1000).toISOString() < revokedAt) {
          sendTo(socket, { type: 'error', message: 'Password changed, please re-login' });
          socket.close(4001, 'Token revoked');
          return;
        }
      } catch {
        // decode failure, continue
      }
    }
  } catch {
    sendTo(socket, { type: 'error', message: 'Invalid or expired token' });
    socket.close(4001, 'Authentication failed');
    return;
  }

  const authSocket = socket as AuthenticatedSocket;
  authSocket.userId = decoded.userId;
  authSocket.isAlive = true;
  authSocket.connectedAt = new Date().toISOString();

  registerUserSocket(decoded.userId, authSocket);
  lastPongAt.set(authSocket, Date.now());

  const user = await userRepository.findById(decoded.userId);
  logger.info(`WebSocket connected: user=${decoded.userId} nickname=${user?.nickname || 'unknown'}`);

  sendTo(authSocket, {
    type: 'connected',
    userId: decoded.userId,
    nickname: user?.nickname || user?.username || 'unknown',
    timestamp: new Date().toISOString(),
  });

  // 通知其他人：该用户上线
  broadcastPresence(decoded.userId, true);
  void presenceService.touchLastSeen(decoded.userId);

  socket.on('message', (raw) => {
    if (!checkRateLimit(authSocket)) {
      sendTo(authSocket, { type: 'error', message: '消息发送过于频繁，请稍后再试' });
      return;
    }

    let msg: WSMessage;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      sendTo(authSocket, { type: 'error', message: 'Invalid JSON' });
      return;
    }

    // Fire and forget - handlers are async, errors are logged but don't crash the socket
    (async () => {
      try {
        switch (msg.type) {
          case 'chat_message':
            await handleChatMessage(authSocket, msg);
            break;
          case 'typing':
            await handleTyping(authSocket, msg);
            break;
          case 'read_receipt':
            await handleReadReceipt(authSocket, msg);
            break;
          case 'join_room':
            await handleJoinRoom(authSocket, msg);
            break;
          case 'leave_room':
            await handleLeaveRoom(authSocket, msg);
            break;
          case 'recall_message':
            await handleRecallMessage(authSocket, msg);
            break;
          case 'edit_message':
            await handleEditMessage(authSocket, msg);
            break;
          case 'add_reaction':
            await handleAddReaction(authSocket, msg);
            break;
          case 'remove_reaction':
            await handleRemoveReaction(authSocket, msg);
            break;
          case 'sync_request':
            await handleSyncRequest(authSocket, msg);
            break;
          case 'fetch_offline':
            await handleFetchOffline(authSocket, msg);
            break;
          case 'ping':
            sendTo(authSocket, { type: 'pong', timestamp: Date.now() });
            break;
          default:
            sendTo(authSocket, { type: 'error', message: `Unknown message type: ${msg.type}` });
        }
      } catch (err) {
        logger.error(`WebSocket handler error for user=${decoded.userId}`, { error: (err as Error).message });
        sendTo(authSocket, { type: 'error', message: 'Internal error processing message' });
      }
    })();
  });

  socket.on('pong', () => {
    authSocket.isAlive = true;
    lastPongAt.set(authSocket, Date.now());
  });

  socket.on('close', async (code, reason) => {
    logger.info(`WebSocket disconnected: user=${decoded.userId} code=${code} reason=${reason}`);

    const rooms = socketRooms.get(authSocket);
    const nickname = user?.nickname || user?.username || 'unknown';
    if (rooms) {
      for (const roomId of rooms) {
        broadcastToRoom(roomId, {
          type: 'user_left',
          roomId,
          userId: decoded.userId,
          nickname,
        });
      }
    }

    removeSocketFromAllRooms(authSocket);
    unregisterUserSocket(decoded.userId, authSocket);
    cleanupRateLimit(authSocket);
    lastPongAt.delete(authSocket);

    // 如果该用户没有任何连接了 → 标记离线
    if (!userSockets.has(decoded.userId)) {
      await presenceService.markOffline(decoded.userId);
      broadcastPresence(decoded.userId, false);
    }
  });

  socket.on('error', (err) => {
    logger.error(`WebSocket error for user=${decoded.userId}`, { error: err.message });
  });
}

// ==================== Server Setup ====================

let heartbeatInterval: ReturnType<typeof setInterval> | null = null;

export function setupWebSocket(server: Server): WebSocketServer {
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 64 * 1024,
  });

  wss.on('connection', (socket, req) => {
    handleConnection(socket, req).catch((err) => {
      logger.error('WebSocket connection handler error', { error: err.message });
      try {
        socket.close(1011, 'Internal error');
      } catch {
        // ignore
      }
    });
  });

  heartbeatInterval = setInterval(() => {
    const now = Date.now();
    wss.clients.forEach((ws) => {
      const socket = ws as AuthenticatedSocket;
      // 心跳超时检测
      const lastPong = lastPongAt.get(socket);
      if (lastPong && now - lastPong > HEARTBEAT_TIMEOUT_MS) {
        logger.warn(`WebSocket heartbeat timeout, terminating user=${socket.userId || 'unknown'}`);
        socket.terminate();
        return;
      }
      if (!socket.isAlive) {
        logger.warn(`WebSocket marked dead, terminating user=${socket.userId || 'unknown'}`);
        socket.terminate();
        return;
      }
      socket.isAlive = false;
      socket.ping();
    });
  }, 30_000);

  wss.on('close', () => {
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
  });

  logger.info('WebSocket server attached at /ws');
  return wss;
}

export function shutdownWebSocket(wss: WebSocketServer): void {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }

  wss.clients.forEach((ws) => {
    ws.close(1001, 'Server shutting down');
  });

  wss.close(() => {
    logger.info('WebSocket server closed');
  });
}

// ==================== Exports for testing / external use ====================

export {
  roomMembers,
  userSockets,
  socketRooms,
  getOnlineUsersInRoom,
  buildOnlineUser,
  broadcastToRoom,
  broadcastPresence,
};