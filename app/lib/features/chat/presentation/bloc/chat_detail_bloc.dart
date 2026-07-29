import 'dart:async';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:equatable/equatable.dart';
import '../../data/services/chat_api_service.dart';
import '../../../../core/network/ws_client.dart';
import '../../../../core/storage/message_cache.dart';

// ==================== Events ====================

sealed class ChatDetailEvent extends Equatable {
  const ChatDetailEvent();
  @override List<Object?> get props => [];
}

final class LoadMessages extends ChatDetailEvent {
  final String roomId;
  const LoadMessages(this.roomId);
  @override List<Object?> get props => [roomId];
}

final class LoadMoreMessages extends ChatDetailEvent {
  final String roomId;
  final String before;
  const LoadMoreMessages({required this.roomId, required this.before});
  @override List<Object?> get props => [roomId, before];
}

final class SendMessage extends ChatDetailEvent {
  final String roomId;
  final String content;
  final String type;
  final String? replyToMessageId;
  final String? mediaUrl;
  final Map<String, dynamic>? mediaMeta;
  const SendMessage({
    required this.roomId, required this.content, this.type = 'text',
    this.replyToMessageId, this.mediaUrl, this.mediaMeta,
  });
  @override List<Object?> get props => [roomId, content, type];
}

final class SendTyping extends ChatDetailEvent {
  final String roomId;
  const SendTyping(this.roomId);
  @override List<Object?> get props => [roomId];
}

final class SendReadReceipt extends ChatDetailEvent {
  final String roomId;
  const SendReadReceipt(this.roomId);
  @override List<Object?> get props => [roomId];
}

final class RecallMessage extends ChatDetailEvent {
  final String roomId;
  final String messageId;
  const RecallMessage({required this.roomId, required this.messageId});
  @override List<Object?> get props => [roomId, messageId];
}

final class EditMessage extends ChatDetailEvent {
  final String roomId;
  final String messageId;
  final String newContent;
  const EditMessage({required this.roomId, required this.messageId, required this.newContent});
  @override List<Object?> get props => [roomId, messageId, newContent];
}

final class AddReaction extends ChatDetailEvent {
  final String roomId;
  final String messageId;
  final String emoji;
  const AddReaction({required this.roomId, required this.messageId, required this.emoji});
  @override List<Object?> get props => [roomId, messageId, emoji];
}

final class RemoveReaction extends ChatDetailEvent {
  final String roomId;
  final String messageId;
  final String emoji;
  const RemoveReaction({required this.roomId, required this.messageId, required this.emoji});
  @override List<Object?> get props => [roomId, messageId, emoji];
}

final class JoinRoom extends ChatDetailEvent {
  final String roomId;
  const JoinRoom(this.roomId);
  @override List<Object?> get props => [roomId];
}

final class LeaveRoom extends ChatDetailEvent {
  final String roomId;
  const LeaveRoom(this.roomId);
  @override List<Object?> get props => [roomId];
}

final class TypingReceived extends ChatDetailEvent {
  final String userId;
  final String nickname;
  const TypingReceived({required this.userId, required this.nickname});
  @override List<Object?> get props => [userId, nickname];
}

final class WsMessageReceived extends ChatDetailEvent {
  final ChatMessageData msg;
  final String roomId;
  const WsMessageReceived({required this.msg, required this.roomId});
  @override List<Object?> get props => [msg, roomId];
}

final class WsMessageUpdated extends ChatDetailEvent {
  final String roomId;
  final String messageId;
  final ChatMessageData msg;
  /// T1.3: true 表示 server-wins 覆盖本地未保存的版本
  final bool conflict;
  final String? reason;
  const WsMessageUpdated({
    required this.roomId,
    required this.messageId,
    required this.msg,
    this.conflict = false,
    this.reason,
  });
  @override List<Object?> get props => [roomId, messageId, msg, conflict, reason];
}

final class WsMessageRecalled extends ChatDetailEvent {
  final String roomId;
  final String messageId;
  final ChatMessageData? msg;
  const WsMessageRecalled({required this.roomId, required this.messageId, this.msg});
  @override List<Object?> get props => [roomId, messageId];
}

final class WsReactionAdded extends ChatDetailEvent {
  final String roomId;
  final String messageId;
  final String emoji;
  final List<ReactionGroup> reactions;
  const WsReactionAdded({required this.roomId, required this.messageId, required this.emoji, required this.reactions});
  @override List<Object?> get props => [roomId, messageId, emoji];
}

final class WsReactionRemoved extends ChatDetailEvent {
  final String roomId;
  final String messageId;
  final String emoji;
  final List<ReactionGroup> reactions;
  const WsReactionRemoved({required this.roomId, required this.messageId, required this.emoji, required this.reactions});
  @override List<Object?> get props => [roomId, messageId, emoji];
}

final class WsUserJoined extends ChatDetailEvent {
  final String userId;
  final String nickname;
  const WsUserJoined({required this.userId, required this.nickname});
  @override List<Object?> get props => [userId, nickname];
}

final class WsUserLeft extends ChatDetailEvent {
  final String userId;
  final String nickname;
  const WsUserLeft({required this.userId, required this.nickname});
  @override List<Object?> get props => [userId, nickname];
}

/// 重发死信消息
final class ResendMessage extends ChatDetailEvent {
  final String clientMsgId;
  const ResendMessage(this.clientMsgId);
  @override List<Object?> get props => [clientMsgId];
}

/// 收到死信事件
final class WsMessageDead extends ChatDetailEvent {
  final String clientMsgId;
  final Map<String, dynamic> payload;
  const WsMessageDead({required this.clientMsgId, required this.payload});
  @override List<Object?> get props => [clientMsgId];
}

// ==================== State ====================

sealed class ChatDetailState extends Equatable {
  const ChatDetailState();
  @override List<Object?> get props => [];
}

final class ChatDetailInitial extends ChatDetailState {
  const ChatDetailInitial();
}

final class ChatDetailLoading extends ChatDetailState {
  const ChatDetailLoading();
}

final class ChatDetailLoaded extends ChatDetailState {
  final String roomId;
  final List<ChatMessageData> messages;
  final bool hasMore;
  final bool loadingMore;
  final String? typingUserId;
  final String? typingNickname;
  final Set<String> onlineUserIds;
  final String? error;
  final Set<String> deadMessageIds;
  const ChatDetailLoaded({
    required this.roomId, required this.messages, this.hasMore = true,
    this.loadingMore = false, this.typingUserId, this.typingNickname,
    this.onlineUserIds = const {}, this.error,
    this.deadMessageIds = const {},
  });
  @override List<Object?> get props => [roomId, messages, hasMore, loadingMore, typingUserId, typingNickname, onlineUserIds, error, deadMessageIds];
}

final class ChatDetailError extends ChatDetailState {
  final String message;
  const ChatDetailError(this.message);
  @override List<Object?> get props => [message];
}

// ==================== Bloc ====================

class ChatDetailBloc extends Bloc<ChatDetailEvent, ChatDetailState> {
  final ChatApiService _apiService;
  final WsClient _wsClient;
  StreamSubscription? _wsSub;
  Timer? _typingTimer;

  ChatDetailBloc({required ChatApiService apiService, required WsClient wsClient})
      : _apiService = apiService,
        _wsClient = wsClient,
        super(const ChatDetailInitial()) {
    on<LoadMessages>(_onLoadMessages);
    on<LoadMoreMessages>(_onLoadMore);
    on<SendMessage>(_onSendMessage);
    on<SendTyping>(_onSendTyping);
    on<SendReadReceipt>(_onSendReadReceipt);
    on<RecallMessage>(_onRecall);
    on<EditMessage>(_onEdit);
    on<AddReaction>(_onAddReaction);
    on<RemoveReaction>(_onRemoveReaction);
    on<JoinRoom>(_onJoinRoom);
    on<LeaveRoom>(_onLeaveRoom);
    on<TypingReceived>(_onTypingReceived);
    on<WsMessageReceived>(_onWsMessageReceived);
    on<WsMessageUpdated>(_onWsMessageUpdated);
    on<WsMessageRecalled>(_onWsMessageRecalled);
    on<WsReactionAdded>(_onWsReactionAdded);
    on<WsReactionRemoved>(_onWsReactionRemoved);
    on<WsUserJoined>(_onWsUserJoined);
    on<WsUserLeft>(_onWsUserLeft);
    on<ResendMessage>(_onResendMessage);
    on<WsMessageDead>(_onWsMessageDead);
  }

  void startListening(String roomId) {
    _wsSub?.cancel();
    _wsSub = _wsClient.events.listen((event) {
      if (event is MessageReceived && event.roomId == roomId) {
        add(WsMessageReceived(msg: event.message, roomId: event.roomId));
      } else if (event is TypingEvent && event.roomId == roomId) {
        add(TypingReceived(userId: event.userId, nickname: event.nickname));
      } else if (event is ReadReceiptEvent && event.roomId == roomId) {
        // could update message read status here
      } else if (event is MessageUpdated && event.roomId == roomId) {
        add(WsMessageUpdated(
          roomId: event.roomId,
          messageId: event.messageId,
          msg: event.message,
          conflict: event.conflict,
          reason: event.reason,
        ));
      } else if (event is MessageRecalled && event.roomId == roomId) {
        add(WsMessageRecalled(roomId: event.roomId, messageId: event.messageId, msg: event.message));
      } else if (event is ReactionAdded && event.roomId == roomId) {
        add(WsReactionAdded(roomId: event.roomId, messageId: event.messageId, emoji: event.emoji, reactions: event.reactions));
      } else if (event is ReactionRemoved && event.roomId == roomId) {
        add(WsReactionRemoved(roomId: event.roomId, messageId: event.messageId, emoji: event.emoji, reactions: event.reactions));
      } else if (event is UserJoinedRoom && event.roomId == roomId) {
        add(WsUserJoined(userId: event.userId, nickname: event.nickname));
      } else if (event is UserLeftRoom && event.roomId == roomId) {
        add(WsUserLeft(userId: event.userId, nickname: event.nickname));
      } else if (event is MessageDead) {
        add(WsMessageDead(clientMsgId: event.clientMsgId, payload: event.payload));
      }
    });
  }

  void stopListening() {
    _wsSub?.cancel();
    _wsSub = null;
  }

  @override
  Future<void> close() {
    stopListening();
    _typingTimer?.cancel();
    return super.close();
  }

  Future<void> _onLoadMessages(LoadMessages event, Emitter<ChatDetailState> emit) async {
    emit(const ChatDetailLoading());
    // T0.3.1 第一步：先读缓存，立刻 emit（用户瞬间看到历史）
    final cache = MessageCache.instance;
    List<ChatMessageData> cached = const [];
    if (cache.isReady) {
      try {
        final entities = await cache.getByRoom(event.roomId);
        cached = entities.map((e) => e.toChatMessageData()).toList();
      } catch (_) {
        // 缓存读失败不阻断
      }
    }
    if (cached.isNotEmpty) {
      emit(ChatDetailLoaded(roomId: event.roomId, messages: cached, hasMore: true));
    }

    // T0.3.2 第二步：服务端拉取 + merge（去重 + 服务端优先）
    try {
      final raw = await _apiService.getMessages(event.roomId);
      final remote = raw.map((m) => ChatMessageData(
        id: m.id, roomId: m.roomId, senderId: m.senderId,
        content: m.content, type: m.type, senderName: m.senderName,
        senderAvatar: m.senderAvatar, createdAt: m.createdAt,
      )).toList();

      // merge：服务端权威，但保留本地独有的 sending/dead 状态消息
      final merged = _mergeMessages(cached, remote);

      // T0.3.1 续：把服务端结果落盘缓存
      if (cache.isReady) {
        unawaited(cache.saveBatch(
          remote.map((m) => chatMessageDataToEntity(
            m,
            status: MessageStatus.sent,
            lastModifiedAt: m.createdAt,
          )).toList(),
        ));
      }

      emit(ChatDetailLoaded(
        roomId: event.roomId,
        messages: merged,
        hasMore: remote.length >= 50,
      ));
    } catch (e) {
      if (cached.isEmpty) {
        emit(ChatDetailError(e.toString()));
      }
      // 否则保留缓存数据，只设 error 字段提示
      else {
        emit(ChatDetailLoaded(
          roomId: event.roomId, messages: cached,
          hasMore: true, error: e.toString(),
        ));
      }
    }
  }

  /// 合并缓存和服务端消息：服务端权威，但本地特有的 sending/dead 暂态保留
  List<ChatMessageData> _mergeMessages(
    List<ChatMessageData> cached,
    List<ChatMessageData> remote,
  ) {
    final result = <ChatMessageData>[];
    final remoteIds = remote.map((m) => m.id).toSet();
    final remoteClientIds = remote
        .map((m) => m.clientMsgId)
        .whereType<String>()
        .toSet();

    // 先放服务端消息
    result.addAll(remote);

    // 缓存独有的（一般是 sending/dead 暂态）追加到末尾
    for (final c in cached) {
      final isInRemote = remoteIds.contains(c.id) ||
          (c.clientMsgId != null && remoteClientIds.contains(c.clientMsgId));
      if (!isInRemote) result.add(c);
    }

    // 按 createdAt 升序
    result.sort((a, b) => a.createdAt.compareTo(b.createdAt));
    return result;
  }

  Future<void> _onLoadMore(LoadMoreMessages event, Emitter<ChatDetailState> emit) async {
    if (state is! ChatDetailLoaded) return;
    final current = state as ChatDetailLoaded;
    if (!current.hasMore || current.loadingMore) return;
    emit(ChatDetailLoaded(
      roomId: current.roomId, messages: current.messages,
      hasMore: current.hasMore, loadingMore: true,
      typingUserId: current.typingUserId, typingNickname: current.typingNickname,
      onlineUserIds: current.onlineUserIds,
    ));
    try {
      final raw = await _apiService.getMessages(event.roomId, limit: 50, before: event.before);
      final older = raw.map((m) => ChatMessageData(
        id: m.id, roomId: m.roomId, senderId: m.senderId,
        content: m.content, type: m.type, senderName: m.senderName,
        senderAvatar: m.senderAvatar, createdAt: m.createdAt,
      )).toList();
      emit(ChatDetailLoaded(
        roomId: current.roomId, messages: [...older, ...current.messages],
        hasMore: older.length >= 50, loadingMore: false,
        typingUserId: current.typingUserId, typingNickname: current.typingNickname,
        onlineUserIds: current.onlineUserIds,
      ));
    } catch (e) {
      emit(ChatDetailLoaded(
        roomId: current.roomId, messages: current.messages,
        hasMore: current.hasMore, loadingMore: false,
        typingUserId: current.typingUserId, typingNickname: current.typingNickname,
        onlineUserIds: current.onlineUserIds, error: e.toString(),
      ));
    }
  }

  Future<void> _onSendMessage(SendMessage event, Emitter<ChatDetailState> emit) async {
    try {
      await _wsClient.sendChatMessage(
        roomId: event.roomId,
        content: event.content,
        type: event.type,
        replyToMessageId: event.replyToMessageId,
        mediaUrl: event.mediaUrl,
        mediaMeta: event.mediaMeta,
      );
    } catch (e) {
      if (state is ChatDetailLoaded) {
        final current = state as ChatDetailLoaded;
        emit(ChatDetailLoaded(
          roomId: current.roomId, messages: current.messages,
          hasMore: current.hasMore, typingUserId: current.typingUserId,
          typingNickname: current.typingNickname, onlineUserIds: current.onlineUserIds,
          error: '发送失败: ${e.toString()}',
        ));
      }
    }
  }

  void _onSendTyping(SendTyping event, Emitter<ChatDetailState> emit) {
    _wsClient.sendTyping(event.roomId);
  }

  void _onSendReadReceipt(SendReadReceipt event, Emitter<ChatDetailState> emit) {
    _wsClient.sendReadReceipt(event.roomId);
  }

  void _onRecall(RecallMessage event, Emitter<ChatDetailState> emit) {
    _wsClient.recallMessage(event.roomId, event.messageId);
  }

  void _onEdit(EditMessage event, Emitter<ChatDetailState> emit) {
    // T1.3: 多端同步 — 发送本地缓存的 lastModifiedAt，服务端对比决定 server-wins
    String? cachedLastModifiedAt;
    if (state is ChatDetailLoaded) {
      final current = state as ChatDetailLoaded;
      for (final m in current.messages) {
        if (m.id == event.messageId) {
          // 优先 editedAt > createdAt
          cachedLastModifiedAt = m.editedAt ?? m.createdAt;
          break;
        }
      }
    }
    _wsClient.editMessage(
      event.roomId,
      event.messageId,
      event.newContent,
      lastModifiedAt: cachedLastModifiedAt,
    );
  }

  void _onAddReaction(AddReaction event, Emitter<ChatDetailState> emit) {
    _wsClient.addReaction(event.roomId, event.messageId, event.emoji);
  }

  void _onRemoveReaction(RemoveReaction event, Emitter<ChatDetailState> emit) {
    _wsClient.removeReaction(event.roomId, event.messageId, event.emoji);
  }

  void _onJoinRoom(JoinRoom event, Emitter<ChatDetailState> emit) {
    _wsClient.joinRoom(event.roomId);
  }

  void _onLeaveRoom(LeaveRoom event, Emitter<ChatDetailState> emit) {
    _wsClient.leaveRoom(event.roomId);
  }

  void _onTypingReceived(TypingReceived event, Emitter<ChatDetailState> emit) {
    if (state is! ChatDetailLoaded) return;
    final current = state as ChatDetailLoaded;
    emit(ChatDetailLoaded(
      roomId: current.roomId, messages: current.messages,
      hasMore: current.hasMore, typingUserId: event.userId,
      typingNickname: event.nickname, onlineUserIds: current.onlineUserIds,
    ));
    _typingTimer?.cancel();
    _typingTimer = Timer(const Duration(seconds: 3), () {
      if (state is ChatDetailLoaded) {
        final s = state as ChatDetailLoaded;
        if (s.typingUserId == event.userId) {
          emit(ChatDetailLoaded(
            roomId: s.roomId, messages: s.messages,
            hasMore: s.hasMore, onlineUserIds: s.onlineUserIds,
          ));
        }
      }
    });
  }

  void _onWsMessageReceived(WsMessageReceived event, Emitter<ChatDetailState> emit) {
    if (state is! ChatDetailLoaded) return;
    final current = state as ChatDetailLoaded;
    // 检查去重
    final exists = current.messages.any((m) => m.id == event.msg.id || (event.msg.clientMsgId != null && m.clientMsgId == event.msg.clientMsgId));
    if (exists) return;
    emit(ChatDetailLoaded(
      roomId: current.roomId, messages: [...current.messages, event.msg],
      hasMore: current.hasMore, typingUserId: current.typingUserId,
      typingNickname: current.typingNickname, onlineUserIds: current.onlineUserIds,
    ));
  }

  void _onWsMessageUpdated(WsMessageUpdated event, Emitter<ChatDetailState> emit) {
    if (state is! ChatDetailLoaded) return;
    final current = state as ChatDetailLoaded;
    final updated = current.messages.map((m) {
      if (m.id == event.messageId) return event.msg;
      return m;
    }).toList();
    emit(ChatDetailLoaded(
      roomId: current.roomId, messages: updated,
      hasMore: current.hasMore, typingUserId: current.typingUserId,
      typingNickname: current.typingNickname, onlineUserIds: current.onlineUserIds,
      // T1.3: server-wins 冲突时弹错误提示
      error: event.conflict ? (event.reason ?? '该消息已被其他设备更新') : current.error,
    ));
  }

  void _onWsMessageRecalled(WsMessageRecalled event, Emitter<ChatDetailState> emit) {
    if (state is! ChatDetailLoaded) return;
    final current = state as ChatDetailLoaded;
    final updated = current.messages.map((m) {
      if (m.id == event.messageId && event.msg != null) return event.msg!;
      if (m.id == event.messageId) {
        return m.copyWith(content: '此消息已被撤回', recalledAt: DateTime.now().toIso8601String());
      }
      return m;
    }).toList();
    emit(ChatDetailLoaded(
      roomId: current.roomId, messages: updated,
      hasMore: current.hasMore, typingUserId: current.typingUserId,
      typingNickname: current.typingNickname, onlineUserIds: current.onlineUserIds,
    ));
  }

  void _onWsReactionAdded(WsReactionAdded event, Emitter<ChatDetailState> emit) {
    _updateMessageReactions(event.messageId, event.reactions, emit);
  }

  void _onWsReactionRemoved(WsReactionRemoved event, Emitter<ChatDetailState> emit) {
    _updateMessageReactions(event.messageId, event.reactions, emit);
  }

  void _updateMessageReactions(String messageId, List<ReactionGroup> reactions, Emitter<ChatDetailState> emit) {
    if (state is! ChatDetailLoaded) return;
    final current = state as ChatDetailLoaded;
    final updated = current.messages.map((m) {
      if (m.id == messageId) return m.copyWith(reactions: reactions);
      return m;
    }).toList();
    emit(ChatDetailLoaded(
      roomId: current.roomId, messages: updated,
      hasMore: current.hasMore, typingUserId: current.typingUserId,
      typingNickname: current.typingNickname, onlineUserIds: current.onlineUserIds,
    ));
  }

  void _onWsUserJoined(WsUserJoined event, Emitter<ChatDetailState> emit) {
    if (state is! ChatDetailLoaded) return;
    final current = state as ChatDetailLoaded;
    final online = {...current.onlineUserIds, event.userId};
    emit(ChatDetailLoaded(
      roomId: current.roomId, messages: current.messages,
      hasMore: current.hasMore, typingUserId: current.typingUserId,
      typingNickname: current.typingNickname, onlineUserIds: online,
    ));
  }

  void _onWsUserLeft(WsUserLeft event, Emitter<ChatDetailState> emit) {
    if (state is! ChatDetailLoaded) return;
    final current = state as ChatDetailLoaded;
    final online = {...current.onlineUserIds}..remove(event.userId);
    emit(ChatDetailLoaded(
      roomId: current.roomId, messages: current.messages,
      hasMore: current.hasMore, typingUserId: current.typingUserId,
      typingNickname: current.typingNickname, onlineUserIds: online,
      deadMessageIds: current.deadMessageIds,
    ));
  }

  void _onWsMessageDead(WsMessageDead event, Emitter<ChatDetailState> emit) {
    if (state is! ChatDetailLoaded) return;
    final current = state as ChatDetailLoaded;
    emit(ChatDetailLoaded(
      roomId: current.roomId, messages: current.messages,
      hasMore: current.hasMore, typingUserId: current.typingUserId,
      typingNickname: current.typingNickname,
      onlineUserIds: current.onlineUserIds,
      deadMessageIds: {...current.deadMessageIds, event.clientMsgId},
      error: '消息发送失败，点击重发',
    ));
  }

  Future<void> _onResendMessage(ResendMessage event, Emitter<ChatDetailState> emit) async {
    try {
      await _wsClient.retryMessage(event.clientMsgId);
      if (state is! ChatDetailLoaded) return;
      final current = state as ChatDetailLoaded;
      emit(ChatDetailLoaded(
        roomId: current.roomId, messages: current.messages,
        hasMore: current.hasMore, typingUserId: current.typingUserId,
        typingNickname: current.typingNickname,
        onlineUserIds: current.onlineUserIds,
        deadMessageIds: current.deadMessageIds.difference({event.clientMsgId}),
      ));
    } catch (e) {
      if (state is! ChatDetailLoaded) return;
      final current = state as ChatDetailLoaded;
      emit(ChatDetailLoaded(
        roomId: current.roomId, messages: current.messages,
        hasMore: current.hasMore, typingUserId: current.typingUserId,
        typingNickname: current.typingNickname,
        onlineUserIds: current.onlineUserIds,
        deadMessageIds: current.deadMessageIds,
        error: '重发失败: ${e.toString()}',
      ));
    }
  }
}