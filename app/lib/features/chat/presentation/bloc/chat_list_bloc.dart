import 'dart:async';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:equatable/equatable.dart';
import '../../data/services/chat_api_service.dart';
import '../../../../core/network/ws_client.dart';
import '../../../../core/storage/message_cache.dart';

// ==================== Events ====================

sealed class ChatListEvent extends Equatable {
  const ChatListEvent();
  @override List<Object?> get props => [];
}

final class LoadChatRooms extends ChatListEvent {
  const LoadChatRooms();
}

final class ChatRoomUpdatedWs extends ChatListEvent {
  final String roomId;
  final String? preview;
  const ChatRoomUpdatedWs({required this.roomId, this.preview});
  @override List<Object?> get props => [roomId, preview];
}

final class UpdateUnreadCount extends ChatListEvent {
  final String roomId;
  final int count;
  const UpdateUnreadCount({required this.roomId, required this.count});
  @override List<Object?> get props => [roomId, count];
}

final class MarkRoomRead extends ChatListEvent {
  final String roomId;
  const MarkRoomRead(this.roomId);
  @override List<Object?> get props => [roomId];
}

final class TotalUnreadRefreshed extends ChatListEvent {
  final int total;
  const TotalUnreadRefreshed(this.total);
  @override List<Object?> get props => [total];
}

// ==================== State ====================

sealed class ChatListState extends Equatable {
  const ChatListState();
  @override List<Object?> get props => [];
}

final class ChatListInitial extends ChatListState {
  const ChatListInitial();
}

final class ChatListLoading extends ChatListState {
  const ChatListLoading();
}

final class ChatListLoaded extends ChatListState {
  final List<ChatRoom> rooms;
  final int totalUnread;
  final bool wsConnected;
  const ChatListLoaded({required this.rooms, required this.totalUnread, this.wsConnected = false});
  @override List<Object?> get props => [rooms, totalUnread, wsConnected];
}

final class ChatListError extends ChatListState {
  final String message;
  const ChatListError(this.message);
  @override List<Object?> get props => [message];
}

// ==================== Bloc ====================

class ChatListBloc extends Bloc<ChatListEvent, ChatListState> {
  final ChatApiService _apiService;
  final WsClient _wsClient;
  StreamSubscription? _wsSub;

  ChatListBloc({required ChatApiService apiService, required WsClient wsClient})
      : _apiService = apiService,
        _wsClient = wsClient,
        super(const ChatListInitial()) {
    on<LoadChatRooms>(_onLoad);
    on<ChatRoomUpdatedWs>(_onRoomUpdated);
    on<UpdateUnreadCount>(_onUnreadUpdate);
    on<MarkRoomRead>(_onMarkRead);
    on<TotalUnreadRefreshed>(_onTotalUnreadRefresh);
  }

  void startListening() {
    _wsSub?.cancel();
    _wsSub = _wsClient.events.listen((event) {
      if (event is MessageReceived) {
        add(ChatRoomUpdatedWs(roomId: event.roomId, preview: event.message.content));
      } else if (event is RoomNotificationEvent) {
        add(ChatRoomUpdatedWs(roomId: event.roomId, preview: event.preview));
      }
    });
  }

  @override
  Future<void> close() {
    _wsSub?.cancel();
    return super.close();
  }

  Future<void> _onLoad(LoadChatRooms event, Emitter<ChatListState> emit) async {
    emit(const ChatListLoading());
    final cache = MessageCache.instance;

    // T0.4.2: 先读缓存，立刻 emit（杀进程重开也能看到列表）
    List<ChatRoom> cachedRooms = const [];
    if (cache.isReady) {
      try {
        final cached = await cache.getRoomList();
        if (cached.isNotEmpty) {
          cachedRooms = cached.map(_roomPreviewToChatRoom).toList();
          final total = cachedRooms.fold<int>(0, (sum, r) => sum + r.unreadCount);
          emit(ChatListLoaded(
            rooms: cachedRooms,
            totalUnread: total,
            wsConnected: _wsClient.isConnected,
          ));
        }
      } catch (_) {
        // ignore cache read failure
      }
    }

    try {
      final rooms = await _apiService.getRooms();
      final totalUnread = rooms.fold<int>(0, (sum, r) => sum + r.unreadCount);
      // T0.4.1: 写缓存
      if (cache.isReady) {
        unawaited(cache.saveRoomList(rooms.map(_chatRoomToPreview).toList()));
      }
      emit(ChatListLoaded(rooms: rooms, totalUnread: totalUnread, wsConnected: _wsClient.isConnected));
    } catch (e) {
      if (cachedRooms.isEmpty) {
        emit(ChatListError(e.toString()));
      } else {
        // 保留缓存列表但提示 error
        emit(ChatListLoaded(
          rooms: cachedRooms,
          totalUnread: cachedRooms.fold<int>(0, (sum, r) => sum + r.unreadCount),
          wsConnected: _wsClient.isConnected,
        ));
        // emit a transient error then restore? ChatListLoaded doesn't carry error field
        // —— 简单做法：先 emit 缓存再 emit Error
        emit(ChatListError(e.toString()));
      }
    }
  }

  ChatRoom _roomPreviewToChatRoom(RoomPreviewEntity p) => ChatRoom(
        id: p.roomId,
        type: p.roomType,
        name: p.roomName,
        sectId: p.sectId,
        lastMessage: p.lastMessage,
        lastMessageAt: p.lastMessageAt,
        unreadCount: p.unreadCount,
        peerName: p.peerName,
        peerAvatar: p.peerAvatar,
      );

  RoomPreviewEntity _chatRoomToPreview(ChatRoom r) => RoomPreviewEntity(
        roomId: r.id,
        roomType: r.type,
        roomName: r.name,
        sectId: r.sectId,
        lastMessage: r.lastMessage,
        lastMessageAt: r.lastMessageAt,
        unreadCount: r.unreadCount,
        peerName: r.peerName,
        peerAvatar: r.peerAvatar,
      );

  void _onRoomUpdated(ChatRoomUpdatedWs event, Emitter<ChatListState> emit) {
    if (state is ChatListLoaded) {
      final current = state as ChatListLoaded;
      final updated = current.rooms.map((r) {
        if (r.id == event.roomId) {
          return ChatRoom(
            id: r.id, type: r.type, name: r.name, sectId: r.sectId,
            lastMessage: event.preview ?? r.lastMessage,
            lastMessageAt: DateTime.now().toIso8601String(),
            unreadCount: r.unreadCount + 1,
            peerName: r.peerName, peerAvatar: r.peerAvatar,
          );
        }
        return r;
      }).toList();
      // T0.4.3: 缓存最新预览（杀进程重开不丢最新消息）
      final cache = MessageCache.instance;
      if (cache.isReady && event.preview != null) {
        unawaited(cache.updateRoomLastMessage(event.roomId, preview: event.preview!));
      }
      final total = updated.fold<int>(0, (sum, r) => sum + r.unreadCount);
      emit(ChatListLoaded(rooms: updated, totalUnread: total, wsConnected: _wsClient.isConnected));
    }
  }

  void _onUnreadUpdate(UpdateUnreadCount event, Emitter<ChatListState> emit) {
    if (state is ChatListLoaded) {
      final current = state as ChatListLoaded;
      final updated = current.rooms.map((r) {
        if (r.id == event.roomId) {
          return ChatRoom(
            id: r.id, type: r.type, name: r.name, sectId: r.sectId,
            lastMessage: r.lastMessage, lastMessageAt: r.lastMessageAt,
            unreadCount: event.count, peerName: r.peerName, peerAvatar: r.peerAvatar,
          );
        }
        return r;
      }).toList();
      final total = updated.fold<int>(0, (sum, r) => sum + r.unreadCount);
      emit(ChatListLoaded(rooms: updated, totalUnread: total, wsConnected: _wsClient.isConnected));
    }
  }

  void _onMarkRead(MarkRoomRead event, Emitter<ChatListState> emit) {
    add(UpdateUnreadCount(roomId: event.roomId, count: 0));
    _wsClient.sendReadReceipt(event.roomId);
  }

  void _onTotalUnreadRefresh(TotalUnreadRefreshed event, Emitter<ChatListState> emit) {
    if (state is ChatListLoaded) {
      final current = state as ChatListLoaded;
      emit(ChatListLoaded(rooms: current.rooms, totalUnread: event.total, wsConnected: _wsClient.isConnected));
    }
  }
}