import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';

import '../constants/api_constants.dart';
import '../storage/secure_storage.dart';
import '../storage/message_cache.dart';

// ==================== 事件类型（sealed class） ====================

sealed class WsEvent {
  const WsEvent();
}

class Connected extends WsEvent {
  final String userId;
  final String nickname;
  final DateTime serverTs;
  const Connected({required this.userId, required this.nickname, required this.serverTs});
}

class Disconnected extends WsEvent {
  final int? code;
  final String? reason;
  const Disconnected({this.code, this.reason});
}

class MessageReceived extends WsEvent {
  final String roomId;
  final ChatMessageData message;
  final String? clientMsgId;
  const MessageReceived({required this.roomId, required this.message, this.clientMsgId});
}

class MessageAck extends WsEvent {
  final String clientMsgId;
  final String messageId;
  final String roomId;
  final String serverTs;
  const MessageAck({required this.clientMsgId, required this.messageId, required this.roomId, required this.serverTs});
}

class MessageUpdated extends WsEvent {
  final String roomId;
  final String messageId;
  final ChatMessageData message;
  /// T1.3：true 表示这是服务端推回覆盖本地未保存的版本（server-wins 冲突）
  final bool conflict;
  final String? reason;
  const MessageUpdated({
    required this.roomId,
    required this.messageId,
    required this.message,
    this.conflict = false,
    this.reason,
  });
}

class MessageRecalled extends WsEvent {
  final String roomId;
  final String messageId;
  final String userId;
  final ChatMessageData? message;
  const MessageRecalled({required this.roomId, required this.messageId, required this.userId, this.message});
}

class TypingEvent extends WsEvent {
  final String roomId;
  final String userId;
  final String nickname;
  const TypingEvent({required this.roomId, required this.userId, required this.nickname});
}

class ReadReceiptEvent extends WsEvent {
  final String roomId;
  final String userId;
  final String readAt;
  const ReadReceiptEvent({required this.roomId, required this.userId, required this.readAt});
}

class PresenceChanged extends WsEvent {
  final String userId;
  final bool online;
  final String? lastSeenAt;
  const PresenceChanged({required this.userId, required this.online, this.lastSeenAt});
}

class NotificationReceived extends WsEvent {
  final Map<String, dynamic> data;
  const NotificationReceived(this.data);
}

class RoomPresence extends WsEvent {
  final String roomId;
  final List<String> onlineUserIds;
  const RoomPresence({required this.roomId, required this.onlineUserIds});
}

class UserJoinedRoom extends WsEvent {
  final String roomId;
  final String userId;
  final String nickname;
  const UserJoinedRoom({required this.roomId, required this.userId, required this.nickname});
}

class UserLeftRoom extends WsEvent {
  final String roomId;
  final String userId;
  final String nickname;
  const UserLeftRoom({required this.roomId, required this.userId, required this.nickname});
}

class ReactionAdded extends WsEvent {
  final String roomId;
  final String messageId;
  final String userId;
  final String emoji;
  final List<ReactionGroup> reactions;
  const ReactionAdded({required this.roomId, required this.messageId, required this.userId, required this.emoji, required this.reactions});
}

class ReactionRemoved extends WsEvent {
  final String roomId;
  final String messageId;
  final String userId;
  final String emoji;
  final List<ReactionGroup> reactions;
  const ReactionRemoved({required this.roomId, required this.messageId, required this.userId, required this.emoji, required this.reactions});
}

class GiftReceivedEvent extends WsEvent {
  final Map<String, dynamic> data;
  const GiftReceivedEvent(this.data);
}

class BlockChanged extends WsEvent {
  final String action;
  final String byUserId;
  const BlockChanged({required this.action, required this.byUserId});
}

class MomentsPostCreated extends WsEvent {
  final Map<String, dynamic> data;
  const MomentsPostCreated(this.data);
}

class MomentsPostLiked extends WsEvent {
  final String postId;
  final String userId;
  const MomentsPostLiked({required this.postId, required this.userId});
}

class MomentsPostCommented extends WsEvent {
  final String postId;
  final Map<String, dynamic> comment;
  const MomentsPostCommented({required this.postId, required this.comment});
}

/// 消息被标记为死信（重试达上限）
class MessageDead extends WsEvent {
  final String clientMsgId;
  final Map<String, dynamic> payload;
  final int attempts;
  const MessageDead({required this.clientMsgId, required this.payload, required this.attempts});
}

// ==================== 宗门加入申请（Plan 2 T4.3） ====================

/// 长者/宗主收到：新人提交了加入申请
class SectJoinRequestEvent extends WsEvent {
  final String requestId;
  final String sectId;
  final String sectName;
  final String applicantId;
  final String applicantNickname;
  final int applicantRealmLevel;
  final String? applicantAvatar;
  final String? applicantNote;

  const SectJoinRequestEvent({
    required this.requestId,
    required this.sectId,
    required this.sectName,
    required this.applicantId,
    required this.applicantNickname,
    required this.applicantRealmLevel,
    this.applicantAvatar,
    this.applicantNote,
  });
}

/// 申请人收到：申请被批准
class SectJoinApprovedEvent extends WsEvent {
  final String requestId;
  final String sectId;
  const SectJoinApprovedEvent({required this.requestId, required this.sectId});
}

/// 申请人收到：申请被拒绝
class SectJoinRejectedEvent extends WsEvent {
  final String requestId;
  final String sectId;
  final String? reviewNote;
  const SectJoinRejectedEvent({
    required this.requestId,
    required this.sectId,
    this.reviewNote,
  });
}

class SyncResponse extends WsEvent {
  final List<dynamic> rooms;
  final String serverTs;
  const SyncResponse({required this.rooms, required this.serverTs});
}

class OfflineMessages extends WsEvent {
  final List<dynamic> messages;
  final String serverTs;
  const OfflineMessages({required this.messages, required this.serverTs});
}

class RoomNotificationEvent extends WsEvent {
  final String roomId;
  final String preview;
  final String? senderName;
  const RoomNotificationEvent({required this.roomId, required this.preview, this.senderName});
}

class WsError extends WsEvent {
  final String message;
  final String? code;
  const WsError(this.message, {this.code});
}

class PongReceived extends WsEvent {
  final int timestamp;
  const PongReceived(this.timestamp);
}

class LeaderboardUpdated extends WsEvent {
  final String type;
  final List<Map<String, dynamic>> topEntries;
  const LeaderboardUpdated({required this.type, required this.topEntries});
}

class ChatMessageData {
  final String id;
  final String roomId;
  final String senderId;
  final String content;
  final String type;
  final String? senderName;
  final String? senderAvatar;
  final String createdAt;
  final String? editedAt;
  final String? recalledAt;
  final String? clientMsgId;
  final String? replyToMessageId;
  final String? mediaUrl;
  final Map<String, dynamic>? mediaMeta;
  final List<String>? mentions;
  final List<ReactionGroup>? reactions;

  ChatMessageData({
    required this.id,
    required this.roomId,
    required this.senderId,
    required this.content,
    required this.type,
    this.senderName,
    this.senderAvatar,
    required this.createdAt,
    this.editedAt,
    this.recalledAt,
    this.clientMsgId,
    this.replyToMessageId,
    this.mediaUrl,
    this.mediaMeta,
    this.mentions,
    this.reactions,
  });

  factory ChatMessageData.fromJson(Map<String, dynamic> json) => ChatMessageData(
    id: json['id']?.toString() ?? '',
    roomId: json['room_id']?.toString() ?? '',
    senderId: json['sender_id']?.toString() ?? '',
    content: json['content']?.toString() ?? '',
    type: json['type']?.toString() ?? 'text',
    senderName: json['sender_name']?.toString(),
    senderAvatar: json['sender_avatar']?.toString(),
    createdAt: json['created_at']?.toString() ?? '',
    editedAt: json['edited_at']?.toString(),
    recalledAt: json['recalled_at']?.toString(),
    clientMsgId: json['client_msg_id']?.toString(),
    replyToMessageId: json['reply_to_message_id']?.toString(),
    mediaUrl: json['media_url']?.toString(),
    mediaMeta: json['media_meta'] is Map ? Map<String, dynamic>.from(json['media_meta']) : null,
    mentions: (json['mentions'] as List?)?.map((e) => e.toString()).toList(),
    reactions: (json['reactions'] as List?)?.map((e) => ReactionGroup.fromJson(Map<String, dynamic>.from(e))).toList(),
  );

  ChatMessageData copyWith({
    String? content,
    String? editedAt,
    String? recalledAt,
    List<ReactionGroup>? reactions,
  }) {
    return ChatMessageData(
      id: id,
      roomId: roomId,
      senderId: senderId,
      content: content ?? this.content,
      type: type,
      senderName: senderName,
      senderAvatar: senderAvatar,
      createdAt: createdAt,
      editedAt: editedAt ?? this.editedAt,
      recalledAt: recalledAt ?? this.recalledAt,
      clientMsgId: clientMsgId,
      replyToMessageId: replyToMessageId,
      mediaUrl: mediaUrl,
      mediaMeta: mediaMeta,
      mentions: mentions,
      reactions: reactions ?? this.reactions,
    );
  }
}

class ReactionGroup {
  final String emoji;
  final int count;
  final List<String> userIds;
  ReactionGroup({required this.emoji, required this.count, required this.userIds});

  factory ReactionGroup.fromJson(Map<String, dynamic> json) => ReactionGroup(
    emoji: json['emoji']?.toString() ?? '',
    count: (json['count'] as num?)?.toInt() ?? 0,
    userIds: (json['user_ids'] as List?)?.map((e) => e.toString()).toList() ?? [],
  );
}

// ==================== 队列项 ====================

class _QueuedMessage {
  final Map<String, dynamic> payload;
  int attempts;
  final DateTime enqueuedAt;
  _QueuedMessage({required this.payload, required this.enqueuedAt}) : attempts = 0;
}

// ==================== WsClient ====================

/// WsClient - 全局单例 WebSocket 客户端
///
/// 设计目标：
/// 1. 自动连接管理：指数退避 + jitter 重连
/// 2. 心跳保活：每 25s 发 ping
/// 3. 离线消息队列：断线时入队，重连后批量补发
/// 4. 消息去重：基于 clientMsgId 的 ack 机制
/// 5. 错误分类：网络错 / 认证错 / 服务端错
/// 6. 性能埋点：连接耗时、消息延迟、重连次数
class WsClient {
  WsClient._internal();
  static final WsClient instance = WsClient._internal();

  // ==================== 状态 ====================
  WebSocket? _socket;
  StreamSubscription? _socketSub;
  Timer? _heartbeatTimer;
  Timer? _reconnectTimer;
  int _reconnectAttempt = 0;
  bool _disposed = false;
  bool _connecting = false;
  bool _stopped = false; // 用户主动 stop（如登出）
  String? _lastError;

  // 事件流（broadcast）
  final StreamController<WsEvent> _eventController = StreamController<WsEvent>.broadcast();
  Stream<WsEvent> get events => _eventController.stream;

  // 状态流
  final StreamController<bool> _connectionStateController = StreamController<bool>.broadcast();
  Stream<bool> get connectionState => _connectionStateController.stream;
  bool _isConnected = false;
  bool get isConnected => _isConnected;

  // 离线消息队列
  final List<_QueuedMessage> _outboundQueue = [];
  final int _maxQueueSize = 500;
  final int _maxRetryAttempts = 3;

  // 死信消息（重试达上限后不再重试）
  final List<_QueuedMessage> _deadMessages = [];
  List<Map<String, dynamic>> get deadMessages =>
      _deadMessages.map((q) => q.payload).toList();

  // 待确认消息（clientMsgId -> Completer）
  final Map<String, Completer<Map<String, dynamic>>> _pendingAcks = {};

  // 性能指标
  int _reconnectCount = 0;
  int get reconnectCount => _reconnectCount;
  Duration? _lastConnectionLatency;

  final SecureStorage _storage = SecureStorage.instance;

  /// 可选：app 启动时注入 MessageCache 实例；
  /// 不注入时所有缓存调用降级为 no-op（向后兼容已有单元测试）。
  static MessageCache? cache;
  static void attachCache(MessageCache instance) {
    cache = instance;
  }

  // ==================== 生命周期 ====================

  /// 启动 WS（在用户登录后调用）
  Future<void> connect() async {
    if (_disposed) return;
    _stopped = false;
    if (_isConnected || _connecting) return;
    await _doConnect();
  }

  /// 主动停止（如登出）
  Future<void> stop() async {
    _stopped = true;
    _reconnectAttempt = 0;
    _outboundQueue.clear();
    _deadMessages.clear();
    for (final c in _pendingAcks.values) {
      if (!c.isCompleted) c.completeError('WS stopped');
    }
    _pendingAcks.clear();
    await _closeSocket();
    _isConnected = false;
    _connectionStateController.add(false);
  }

  /// 释放资源（应用退出时）
  Future<void> dispose() async {
    _disposed = true;
    await stop();
    _heartbeatTimer?.cancel();
    _reconnectTimer?.cancel();
    await _eventController.close();
    await _connectionStateController.close();
  }

  // ==================== 发送 ====================

  /// 发送消息（带 clientMsgId 和 ack 等待）
  Future<Map<String, dynamic>> send(
    Map<String, dynamic> payload, {
    Duration ackTimeout = const Duration(seconds: 5),
  }) async {
    if (_disposed) {
      throw StateError('WsClient disposed');
    }

    final clientMsgId = payload['clientMsgId']?.toString() ??
        DateTime.now().microsecondsSinceEpoch.toString();
    payload['clientMsgId'] = clientMsgId;

    // T0.2.2: 发送时立刻以 status=sending 缓存（UI 立即可见"发送中"）
    if (cache != null && payload['type'] == 'chat_message') {
      final roomId = payload['roomId']?.toString();
      if (roomId != null) {
        unawaited(cache!.save(MessageEntity(
          id: 'local:$clientMsgId',
          roomId: roomId,
          senderId: '',
          content: payload['content']?.toString() ?? '',
          type: payload['messageType']?.toString() ?? 'text',
          status: MessageStatus.sending.name,
          createdAt: DateTime.now().toIso8601String(),
          clientMsgId: clientMsgId,
          replyToMessageId: payload['replyToMessageId']?.toString(),
          mediaUrl: payload['mediaUrl']?.toString(),
          mediaMetaJson: payload['mediaMeta'] == null
              ? null
              : jsonEncode(payload['mediaMeta']),
        )));
      }
    }

    final completer = Completer<Map<String, dynamic>>();
    _pendingAcks[clientMsgId] = completer;

    if (_isConnected) {
      _sendRaw(payload);
    } else {
      _enqueue(payload);
    }

    Timer(ackTimeout, () {
      if (!completer.isCompleted) {
        _pendingAcks.remove(clientMsgId);
        if (!completer.isCompleted) {
          completer.completeError(TimeoutException('Ack timeout', ackTimeout));
        }
      }
    });

    return completer.future;
  }

  /// 仅发送（不等 ack）
  void sendFireAndForget(Map<String, dynamic> payload) {
    final clientMsgId = payload['clientMsgId']?.toString() ??
        DateTime.now().microsecondsSinceEpoch.toString();
    payload['clientMsgId'] = clientMsgId;
    if (_isConnected) {
      _sendRaw(payload);
    } else {
      _enqueue(payload);
    }
  }

  void _sendRaw(Map<String, dynamic> payload) {
    try {
      _socket?.add(jsonEncode(payload));
    } catch (e) {
      _lastError = e.toString();
      _enqueue(payload);
    }
  }

  void _enqueue(Map<String, dynamic> payload) {
    final idx = _outboundQueue.indexWhere(
      (q) => q.payload['clientMsgId'] == payload['clientMsgId'],
    );
    if (idx >= 0) {
      _outboundQueue[idx].attempts += 1;
    } else {
      if (_outboundQueue.length >= _maxQueueSize) {
        _outboundQueue.removeAt(0);
      }
      _outboundQueue.add(_QueuedMessage(payload: payload, enqueuedAt: DateTime.now()));
    }
  }

  // ==================== 连接管理 ====================

  Future<void> _doConnect() async {
    if (_stopped || _disposed) return;
    if (_connecting) return;

    _connecting = true;
    final start = DateTime.now();
    try {
      final token = await _storage.getToken();
      if (token == null) {
        _lastError = 'No token';
        _connecting = false;
        _scheduleReconnect();
        return;
      }

      // baseUrl = http://localhost:3000/api/v1 → ws://localhost:3000/api/v1/ws?token=...
      // 服务端 WS 路径是 /ws（在 /api/v1 之外），需要剥除 /api/v1 前缀
      var origin = ApiConstants.baseUrl.replaceFirst(RegExp(r'^http'), 'ws');
      origin = origin.replaceFirst(RegExp(r'/api/v\d+/?$'), '');
      final wsUrl = Uri.parse('$origin/ws?token=$token');

      _socket = await WebSocket.connect(wsUrl.toString())
          .timeout(const Duration(seconds: 8), onTimeout: () {
        throw TimeoutException('WebSocket connect timeout');
      });

      _lastConnectionLatency = DateTime.now().difference(start);
      _reconnectAttempt = 0;
      _connecting = false;
      _isConnected = true;
      _connectionStateController.add(true);

      _socketSub = _socket!.listen(
        _onMessage,
        onError: _onError,
        onDone: _onDone,
        cancelOnError: true,
      );

      _startHeartbeat();

      // 拉取离线 + 多端同步
      _sendRaw({'type': 'fetch_offline'});
      _sendRaw({'type': 'sync_request'});

      // 补发队列
      _flushQueue();
    } catch (e) {
      _connecting = false;
      _lastError = e.toString();
      _isConnected = false;
      _connectionStateController.add(false);
      _scheduleReconnect();
    }
  }

  void _scheduleReconnect() {
    if (_stopped || _disposed) return;
    if (_reconnectTimer?.isActive ?? false) return;

    _reconnectAttempt += 1;
    _reconnectCount += 1;

    final base = math.min(30, math.pow(2, _reconnectAttempt.clamp(1, 6)).toInt());
    final jitter = math.Random().nextInt(1000);
    final delay = Duration(milliseconds: base * 1000 + jitter);

    _reconnectTimer = Timer(delay, () {
      _reconnectTimer = null;
      _doConnect();
    });
  }

  void _startHeartbeat() {
    _heartbeatTimer?.cancel();
    _heartbeatTimer = Timer.periodic(const Duration(seconds: 25), (_) {
      if (_isConnected) {
        try {
          _socket?.add(jsonEncode({'type': 'ping', 'ts': DateTime.now().millisecondsSinceEpoch}));
        } catch (_) {}
      }
    });
  }

  Future<void> _closeSocket() async {
    _heartbeatTimer?.cancel();
    _heartbeatTimer = null;
    await _socketSub?.cancel();
    _socketSub = null;
    try {
      await _socket?.close();
    } catch (_) {}
    _socket = null;
  }

  void _flushQueue() {
    if (!_isConnected) return;
    final snapshot = List<_QueuedMessage>.from(_outboundQueue);
    _outboundQueue.clear();
    for (final q in snapshot) {
      if (q.attempts >= _maxRetryAttempts) {
        _deadMessages.add(q);
        _eventController.add(MessageDead(
          clientMsgId: q.payload['clientMsgId']?.toString() ?? '',
          payload: q.payload,
          attempts: q.attempts,
        ));
        continue;
      }
      _sendRaw(q.payload);
    }
  }

  /// 尝试重发一条死信消息
  Future<Map<String, dynamic>> retryMessage(String clientMsgId) async {
    final idx = _deadMessages.indexWhere(
      (q) => q.payload['clientMsgId']?.toString() == clientMsgId,
    );
    if (idx < 0) {
      throw StateError('Dead message not found: $clientMsgId');
    }
    final q = _deadMessages.removeAt(idx);
    q.attempts = 0; // 重置重试计数
    return send(q.payload);
  }

  // ==================== 事件处理 ====================

  /// 把服务端事件落到本地缓存（T0.2.1 / T0.2.3 / T0.2.4 / T1.3.4 多端同步去重）
  void _applyCacheForEvent(WsEvent event) {
    final c = cache;
    if (c == null) return;
    try {
      if (event is MessageReceived) {
        // T0.2.1: 收到消息时缓存（status=sent）
        unawaited(c.save(chatMessageDataToEntity(
          event.message,
          status: MessageStatus.sent,
          lastModifiedAt: event.message.createdAt,
        )));
      } else if (event is MessageAck) {
        // T0.2.3: 收到 ack → status=sent, id 由 local:clientMsgId 升级到 serverMsgId
        unawaited(c.markSent(
          clientMsgId: event.clientMsgId,
          serverMsgId: event.messageId,
          roomId: event.roomId,
          createdAt: event.serverTs,
        ));
      } else if (event is MessageUpdated) {
        // T1.3.4: 编辑消息 — 多端按 last_modified_at 去重
        unawaited(c.updateContent(
          roomId: event.roomId,
          messageId: event.messageId,
          newContent: event.message.content,
          editedAt: event.message.editedAt ?? DateTime.now().toIso8601String(),
        ));
      } else if (event is MessageRecalled) {
        // T0.2.4 衍生：撤回也算 dead 类终态
        unawaited(c.markRecalled(
          roomId: event.roomId,
          messageId: event.messageId,
          recalledAt: DateTime.now().toIso8601String(),
        ));
      } else if (event is MessageDead) {
        // T0.2.4: 重试达上限 → status=dead
        // roomId 不在 payload 中，回退为全局查找（缓存内 clientMsgId 唯一）
        unawaited(_markDeadByClientMsgId(event.clientMsgId));
      } else if (event is OfflineMessages) {
        // T0.3.4 衍生：离线消息全部落入缓存（多端 sync 兜底）
        for (final raw in event.messages) {
          if (raw is Map) {
            try {
              final msg = ChatMessageData.fromJson(Map<String, dynamic>.from(raw));
              unawaited(c.save(chatMessageDataToEntity(
                msg,
                status: MessageStatus.sent,
                lastModifiedAt: msg.createdAt,
              )));
            } catch (_) {
              // ignore parse failures
            }
          }
        }
      }
    } catch (e) {
      if (kDebugMode) {
        // ignore: avoid_print
        print('[WsClient.cache] error: $e');
      }
    }
  }

  Future<void> _markDeadByClientMsgId(String clientMsgId) async {
    final c = cache;
    if (c == null) return;
    await c.markDeadByClientMsgId(clientMsgId);
  }

  /// T0.2.5: 退到后台时由 WidgetsBindingObserver 调用，立即落盘
  Future<void> onAppPaused() async {
    await cache?.flush();
  }

  void _onMessage(dynamic raw) {
    try {
      final str = raw is String ? raw : utf8.decode(raw as List<int>);
      final json = jsonDecode(str) as Map<String, dynamic>;
      final event = _parseEvent(json);
      if (event != null) {
        _applyCacheForEvent(event);
        if (event is MessageAck) {
          final pending = _pendingAcks.remove(event.clientMsgId);
          if (pending != null && !pending.isCompleted) {
            pending.complete({'messageId': event.messageId, 'serverTs': event.serverTs, 'roomId': event.roomId});
          }
        }
        _eventController.add(event);
      }
    } catch (e) {
      _lastError = 'Parse error: $e';
      _eventController.add(WsError(_lastError!));
    }
  }

  WsEvent? _parseEvent(Map<String, dynamic> json) {
    final type = json['type']?.toString();

    switch (type) {
      case 'connected':
        return Connected(
          userId: json['userId']?.toString() ?? '',
          nickname: json['nickname']?.toString() ?? '',
          serverTs: DateTime.tryParse(json['timestamp']?.toString() ?? '') ?? DateTime.now(),
        );
      case 'disconnected':
        return Disconnected(code: (json['code'] as num?)?.toInt(), reason: json['reason']?.toString());
      case 'new_message':
        return MessageReceived(
          roomId: json['roomId']?.toString() ?? '',
          message: ChatMessageData.fromJson(Map<String, dynamic>.from(json['message'] ?? {})),
          clientMsgId: json['clientMsgId']?.toString(),
        );
      case 'message_ack':
        return MessageAck(
          clientMsgId: json['clientMsgId']?.toString() ?? '',
          messageId: json['messageId']?.toString() ?? '',
          roomId: json['roomId']?.toString() ?? '',
          serverTs: json['serverTs']?.toString() ?? '',
        );
      case 'message_updated':
      case 'message_edited':
        final msg = json['message'];
        return MessageUpdated(
          roomId: json['roomId']?.toString() ?? '',
          messageId: json['messageId']?.toString() ?? '',
          message: ChatMessageData.fromJson(msg is Map ? Map<String, dynamic>.from(msg) : {}),
          conflict: json['conflict'] == true,
          reason: json['reason']?.toString(),
        );
      case 'message_recalled':
        final msg = json['message'];
        return MessageRecalled(
          roomId: json['roomId']?.toString() ?? '',
          messageId: json['messageId']?.toString() ?? '',
          userId: json['userId']?.toString() ?? '',
          message: msg is Map ? ChatMessageData.fromJson(Map<String, dynamic>.from(msg)) : null,
        );
      case 'typing':
        return TypingEvent(
          roomId: json['roomId']?.toString() ?? '',
          userId: json['userId']?.toString() ?? '',
          nickname: json['nickname']?.toString() ?? '',
        );
      case 'read_receipt':
        return ReadReceiptEvent(
          roomId: json['roomId']?.toString() ?? '',
          userId: json['userId']?.toString() ?? '',
          readAt: json['readAt']?.toString() ?? '',
        );
      case 'room_presence':
        return RoomPresence(
          roomId: json['roomId']?.toString() ?? '',
          onlineUserIds: (json['onlineUsers'] as List?)?.map((e) => e.toString()).toList() ?? [],
        );
      case 'user_joined':
        return UserJoinedRoom(
          roomId: json['roomId']?.toString() ?? '',
          userId: json['userId']?.toString() ?? '',
          nickname: json['nickname']?.toString() ?? '',
        );
      case 'user_left':
        return UserLeftRoom(
          roomId: json['roomId']?.toString() ?? '',
          userId: json['userId']?.toString() ?? '',
          nickname: json['nickname']?.toString() ?? '',
        );
      case 'presence':
        return PresenceChanged(
          userId: json['data']?['user_id']?.toString() ?? json['user_id']?.toString() ?? '',
          online: (json['data']?['online'] ?? json['online']) == true,
          lastSeenAt: json['data']?['last_seen_at']?.toString(),
        );
      case 'notification':
        final data = json['data'];
        return NotificationReceived(
          data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{},
        );
      case 'reaction_added':
        return ReactionAdded(
          roomId: json['roomId']?.toString() ?? '',
          messageId: json['messageId']?.toString() ?? '',
          userId: json['userId']?.toString() ?? '',
          emoji: json['emoji']?.toString() ?? '',
          reactions: (json['reactions'] as List?)?.map((e) => ReactionGroup.fromJson(Map<String, dynamic>.from(e))).toList() ?? [],
        );
      case 'reaction_removed':
        return ReactionRemoved(
          roomId: json['roomId']?.toString() ?? '',
          messageId: json['messageId']?.toString() ?? '',
          userId: json['userId']?.toString() ?? '',
          emoji: json['emoji']?.toString() ?? '',
          reactions: (json['reactions'] as List?)?.map((e) => ReactionGroup.fromJson(Map<String, dynamic>.from(e))).toList() ?? [],
        );
      case 'gift_received':
        return GiftReceivedEvent(Map<String, dynamic>.from(json['data'] ?? {}));
      case 'block_changed':
        return BlockChanged(
          action: json['data']?['action']?.toString() ?? '',
          byUserId: json['data']?['by_user_id']?.toString() ?? '',
        );
      case 'moments_post_created':
        return MomentsPostCreated(Map<String, dynamic>.from(json['data'] ?? {}));
      case 'moments_post_liked':
        return MomentsPostLiked(
          postId: json['data']?['post_id']?.toString() ?? '',
          userId: json['data']?['user_id']?.toString() ?? '',
        );
      case 'moments_post_commented':
        return MomentsPostCommented(
          postId: json['data']?['post_id']?.toString() ?? '',
          comment: Map<String, dynamic>.from(json['data']?['comment'] ?? {}),
        );
      case 'sync_response':
        return SyncResponse(
          rooms: (json['rooms'] as List?) ?? [],
          serverTs: json['serverTs']?.toString() ?? '',
        );
      case 'offline_messages':
        return OfflineMessages(
          messages: (json['messages'] as List?) ?? [],
          serverTs: json['serverTs']?.toString() ?? '',
        );
      case 'room_notification':
        return RoomNotificationEvent(
          roomId: json['roomId']?.toString() ?? '',
          preview: json['preview']?.toString() ?? '',
          senderName: json['sender_name']?.toString(),
        );
      case 'error':
        return WsError(json['message']?.toString() ?? 'Unknown error', code: json['code']?.toString());
      case 'pong':
        return PongReceived(DateTime.now().millisecondsSinceEpoch);
      case 'leaderboard_update':
        final data = json['data'] as Map<String, dynamic>? ?? {};
        final entries = (data['entries'] as List?)
            ?.map((e) => Map<String, dynamic>.from(e as Map))
            .toList() ?? [];
        return LeaderboardUpdated(
          type: data['type']?.toString() ?? 'realtime',
          topEntries: entries,
        );
      case 'sect_join_request':
        final data = json['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        return SectJoinRequestEvent(
          requestId: data['request_id']?.toString() ?? '',
          sectId: data['sect_id']?.toString() ?? '',
          sectName: data['sect_name']?.toString() ?? '',
          applicantId: data['applicant_id']?.toString() ?? '',
          applicantNickname: data['applicant_nickname']?.toString() ?? '某道友',
          applicantRealmLevel: (data['applicant_realm_level'] as num?)?.toInt() ?? 0,
          applicantAvatar: data['applicant_avatar']?.toString(),
          applicantNote: data['applicant_note']?.toString(),
        );
      case 'sect_join_approved':
        final data = json['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        return SectJoinApprovedEvent(
          requestId: data['request_id']?.toString() ?? '',
          sectId: data['sect_id']?.toString() ?? '',
        );
      case 'sect_join_rejected':
        final data = json['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        return SectJoinRejectedEvent(
          requestId: data['request_id']?.toString() ?? '',
          sectId: data['sect_id']?.toString() ?? '',
          reviewNote: data['review_note']?.toString(),
        );
      default:
        return null;
    }
  }

  void _onError(Object err, StackTrace? stack) {
    _isConnected = false;
    _connectionStateController.add(false);
    _lastError = err.toString();
    _eventController.add(WsError(err.toString()));
    _scheduleReconnect();
  }

  void _onDone() {
    _isConnected = false;
    _connectionStateController.add(false);
    _heartbeatTimer?.cancel();
    _heartbeatTimer = null;
    _eventController.add(const Disconnected());
    _scheduleReconnect();
  }

  // ==================== 业务封装 ====================

  Future<Map<String, dynamic>> sendChatMessage({
    required String roomId,
    required String content,
    String type = 'text',
    String? clientMsgId,
    String? replyToMessageId,
    String? mediaUrl,
    Map<String, dynamic>? mediaMeta,
  }) {
    final payload = <String, dynamic>{
      'type': 'chat_message',
      'roomId': roomId,
      'content': content,
      'messageType': type,
    };
    if (clientMsgId != null) payload['clientMsgId'] = clientMsgId;
    if (replyToMessageId != null) payload['replyToMessageId'] = replyToMessageId;
    if (mediaUrl != null) payload['mediaUrl'] = mediaUrl;
    if (mediaMeta != null) payload['mediaMeta'] = mediaMeta;
    return send(payload);
  }

  void sendTyping(String roomId) {
    sendFireAndForget({'type': 'typing', 'roomId': roomId});
  }

  void sendReadReceipt(String roomId) {
    sendFireAndForget({'type': 'read_receipt', 'roomId': roomId});
  }

  void joinRoom(String roomId) {
    sendFireAndForget({'type': 'join_room', 'roomId': roomId});
  }

  void leaveRoom(String roomId) {
    sendFireAndForget({'type': 'leave_room', 'roomId': roomId});
  }

  void recallMessage(String roomId, String messageId) {
    sendFireAndForget({'type': 'recall_message', 'roomId': roomId, 'messageId': messageId});
  }

  void editMessage(String roomId, String messageId, String newContent, {String? lastModifiedAt}) {
    sendFireAndForget({
      'type': 'edit_message',
      'roomId': roomId,
      'messageId': messageId,
      'content': newContent,
      if (lastModifiedAt != null) 'lastModifiedAt': lastModifiedAt,
    });
  }

  void addReaction(String roomId, String messageId, String emoji) {
    sendFireAndForget({'type': 'add_reaction', 'roomId': roomId, 'messageId': messageId, 'emoji': emoji});
  }

  void removeReaction(String roomId, String messageId, String emoji) {
    sendFireAndForget({'type': 'remove_reaction', 'roomId': roomId, 'messageId': messageId, 'emoji': emoji});
  }

  Future<void> forceReconnect() async {
    await _closeSocket();
    _reconnectAttempt = 0;
    await _doConnect();
  }

  Map<String, dynamic> getStats() => {
    'reconnect_count': _reconnectCount,
    'is_connected': _isConnected,
    'last_connection_latency_ms': _lastConnectionLatency?.inMilliseconds,
    'queue_size': _outboundQueue.length,
    'pending_acks': _pendingAcks.length,
    'last_error': _lastError,
  };

  void logStats() {
    if (kDebugMode) {
      // ignore: avoid_print
      print('[WsClient] ${getStats()}');
    }
  }
}