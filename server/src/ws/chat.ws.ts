import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { Server } from 'http';
import { authService } from '../services/auth.service';
import { tokenBlacklistRepository } from '../models/token-blacklist.repository';
import { messageRepository } from '../models/message.repository';
import { userRepository } from '../models/user.repository';
import db from '../models/database';
import { logger } from '../utils/logger';
import { URL } from 'url';

// ==================== Types ====================

interface AuthenticatedSocket extends WebSocket {
  userId: string;
  isAlive: boolean;
}

interface WSMessage {
  type: 'chat_message' | 'typing' | 'read_receipt' | 'ping' | 'join_room' | 'leave_room';
  roomId?: string;
  content?: string;
  messageType?: string;
  messageId?: string;
}

interface OnlineUser {
  userId: string;
  nickname: string;
  avatar: string | null;
  connectedAt: string;
}

// ==================== State ====================

// Map<roomId, Set<socket>> - which sockets are subscribed to which rooms
const roomMembers = new Map<string, Set<AuthenticatedSocket>>();

// Map<userId, Set<socket>> - a user may have multiple connections (tabs/devices)
const userSockets = new Map<string, Set<AuthenticatedSocket>>();

// Map<socket, Set<roomId>> - which rooms a socket has joined
const socketRooms = new Map<AuthenticatedSocket, Set<string>>();

// Rate limiting: per-socket message counters (reset every minute)
const rateLimitMap = new Map<AuthenticatedSocket, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 60; // max messages per window
const RATE_LIMIT_WINDOW = 60_000; // 1 minute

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

/** Send a JSON message to a single socket */
function sendTo(socket: WebSocket, data: object): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(data));
  }
}

/** Broadcast a message to all sockets in a room, optionally excluding one */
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

/** Get list of online user IDs in a room */
function getOnlineUsersInRoom(roomId: string): string[] {
  const room = roomMembers.get(roomId);
  if (!room) return [];

  const userIds = new Set<string>();
  for (const socket of room) {
    userIds.add(socket.userId);
  }
  return Array.from(userIds);
}

/** Build an OnlineUser object for presence info */
function buildOnlineUser(userId: string): OnlineUser | null {
  const user = userRepository.findById(userId);
  if (!user) return null;
  return {
    userId: user.id,
    nickname: user.nickname || user.username,
    avatar: user.avatar,
    connectedAt: new Date().toISOString(),
  };
}

// ==================== Message Handlers ====================

function handleChatMessage(socket: AuthenticatedSocket, msg: WSMessage): void {
  const { roomId, content, messageType } = msg;

  if (!roomId || !content || !content.trim()) {
    sendTo(socket, { type: 'error', message: 'roomId and content are required' });
    return;
  }

  if (content.length > 5000) {
    sendTo(socket, { type: 'error', message: '消息内容最多5000个字符' });
    return;
  }

  // Validate message type
  const allowedTypes = ['text', 'image'];
  if (messageType && !allowedTypes.includes(messageType)) {
    sendTo(socket, { type: 'error', message: 'Invalid message type' });
    return;
  }

  // Verify room membership
  if (!messageRepository.isRoomMember(roomId, socket.userId)) {
    sendTo(socket, { type: 'error', message: 'Not a member of this room' });
    return;
  }

  // Persist the message via the existing repository
  const savedMessage = messageRepository.sendMessage(
    roomId,
    socket.userId,
    content.trim(),
    messageType || 'text',
  );

  // Fetch sender info for the broadcast payload
  const sender = userRepository.findById(socket.userId);
  const broadcastPayload = {
    type: 'new_message',
    roomId,
    message: {
      ...savedMessage,
      sender_name: sender?.nickname || sender?.username || 'unknown',
      sender_avatar: sender?.avatar || null,
    },
  };

  // Broadcast to everyone in the room (including sender for confirmation)
  broadcastToRoom(roomId, broadcastPayload);

  // If this is a private room, also send a push notification to the other member
  const room = messageRepository.findRoomById(roomId);
  if (room && room.type === 'private') {
    const members = db.prepare(
      'SELECT user_id FROM chat_room_members WHERE room_id = ? AND user_id != ?',
    ).all(roomId, socket.userId) as { user_id: string }[];

    for (const m of members) {
      // Send a lightweight notification to the recipient's other connections
      const recipientSockets = userSockets.get(m.user_id);
      if (recipientSockets) {
        for (const s of recipientSockets) {
          // Only notify sockets that are NOT already in this room
          const rooms = socketRooms.get(s);
          if (!rooms || !rooms.has(roomId)) {
            sendTo(s, {
              type: 'room_notification',
              roomId,
              preview: content.trim().substring(0, 50),
              sender_name: sender?.nickname || sender?.username || 'unknown',
            });
          }
        }
      }
    }
  }
}

function handleTyping(socket: AuthenticatedSocket, msg: WSMessage): void {
  const { roomId } = msg;
  if (!roomId) return;

  if (!messageRepository.isRoomMember(roomId, socket.userId)) return;

  const sender = userRepository.findById(socket.userId);
  broadcastToRoom(roomId, {
    type: 'typing',
    roomId,
    userId: socket.userId,
    nickname: sender?.nickname || sender?.username || 'unknown',
  }, socket); // exclude sender
}

function handleReadReceipt(socket: AuthenticatedSocket, msg: WSMessage): void {
  const { roomId } = msg;
  if (!roomId) return;

  if (!messageRepository.isRoomMember(roomId, socket.userId)) return;

  // Mark as read in DB
  messageRepository.markRoomRead(roomId, socket.userId);

  // Notify other members in the room
  broadcastToRoom(roomId, {
    type: 'read_receipt',
    roomId,
    userId: socket.userId,
    readAt: new Date().toISOString(),
  }, socket);
}

function handleJoinRoom(socket: AuthenticatedSocket, msg: WSMessage): void {
  const { roomId } = msg;
  if (!roomId) return;

  if (!messageRepository.isRoomMember(roomId, socket.userId)) {
    sendTo(socket, { type: 'error', message: 'Not a member of this room' });
    return;
  }

  addSocketToRoom(socket, roomId);

  // Notify others in the room
  const sender = userRepository.findById(socket.userId);
  broadcastToRoom(roomId, {
    type: 'user_joined',
    roomId,
    userId: socket.userId,
    nickname: sender?.nickname || sender?.username || 'unknown',
  }, socket);

  // Send current online users in this room to the joining user
  const onlineUserIds = getOnlineUsersInRoom(roomId);
  sendTo(socket, {
    type: 'room_presence',
    roomId,
    onlineUsers: onlineUserIds,
  });
}

function handleLeaveRoom(socket: AuthenticatedSocket, msg: WSMessage): void {
  const { roomId } = msg;
  if (!roomId) return;

  if (!messageRepository.isRoomMember(roomId, socket.userId)) return;

  removeSocketFromRoom(socket, roomId);

  const sender = userRepository.findById(socket.userId);
  broadcastToRoom(roomId, {
    type: 'user_left',
    roomId,
    userId: socket.userId,
    nickname: sender?.nickname || sender?.username || 'unknown',
  });
}

// ==================== Connection Lifecycle ====================

function handleConnection(socket: WebSocket, req: IncomingMessage): void {
  // -- Authenticate via query param token --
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

    // Check token blacklist
    if (decoded.jti && authService.isTokenBlacklisted(decoded.jti)) {
      sendTo(socket, { type: 'error', message: 'Token has been revoked' });
      socket.close(4001, 'Token revoked');
      return;
    }

    // Check password change revocation
    const jwt = require('jsonwebtoken');
    const revokedAt = tokenBlacklistRepository.getUserRevokedAt(decoded.userId);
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

  // Register this socket
  registerUserSocket(decoded.userId, authSocket);

  const user = userRepository.findById(decoded.userId);
  logger.info(`WebSocket connected: user=${decoded.userId} nickname=${user?.nickname || 'unknown'}`);

  // Send welcome / confirmation
  sendTo(authSocket, {
    type: 'connected',
    userId: decoded.userId,
    nickname: user?.nickname || user?.username || 'unknown',
    timestamp: new Date().toISOString(),
  });

  // -- Handle incoming messages --
  socket.on('message', (raw) => {
    // Rate limiting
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

    switch (msg.type) {
      case 'chat_message':
        handleChatMessage(authSocket, msg);
        break;
      case 'typing':
        handleTyping(authSocket, msg);
        break;
      case 'read_receipt':
        handleReadReceipt(authSocket, msg);
        break;
      case 'join_room':
        handleJoinRoom(authSocket, msg);
        break;
      case 'leave_room':
        handleLeaveRoom(authSocket, msg);
        break;
      case 'ping':
        sendTo(authSocket, { type: 'pong', timestamp: Date.now() });
        break;
      default:
        sendTo(authSocket, { type: 'error', message: `Unknown message type: ${msg.type}` });
    }
  });

  // -- Handle pong for heartbeat --
  socket.on('pong', () => {
    authSocket.isAlive = true;
  });

  // -- Handle disconnection --
  socket.on('close', (code, reason) => {
    logger.info(`WebSocket disconnected: user=${decoded.userId} code=${code} reason=${reason}`);

    // Notify all rooms this socket was in
    const rooms = socketRooms.get(authSocket);
    if (rooms) {
      for (const roomId of rooms) {
        broadcastToRoom(roomId, {
          type: 'user_left',
          roomId,
          userId: decoded.userId,
          nickname: user?.nickname || user?.username || 'unknown',
        });
      }
    }

    // Cleanup
    removeSocketFromAllRooms(authSocket);
    unregisterUserSocket(decoded.userId, authSocket);
    cleanupRateLimit(authSocket);
  });

  socket.on('error', (err) => {
    logger.error(`WebSocket error for user=${decoded.userId}`, { error: err.message });
  });
}

// ==================== Server Setup ====================

// Heartbeat interval handle (so it can be cleaned up)
let heartbeatInterval: ReturnType<typeof setInterval> | null = null;

/**
 * Attach a WebSocket server to an existing HTTP server.
 * Call this once after creating the HTTP server in index.ts.
 */
export function setupWebSocket(server: Server): WebSocketServer {
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 64 * 1024, // 64KB 限制，防止超大消息耗尽内存
  });

  wss.on('connection', handleConnection);

  // Heartbeat: ping every 30s, terminate if no pong within 10s
  heartbeatInterval = setInterval(() => {
    wss.clients.forEach((ws) => {
      const socket = ws as AuthenticatedSocket;
      if (!socket.isAlive) {
        logger.warn(`WebSocket heartbeat timeout, terminating user=${socket.userId || 'unknown'}`);
        return socket.terminate();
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

/**
 * Graceful shutdown helper - call from the app shutdown handler.
 */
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
};
