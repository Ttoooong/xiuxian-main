// ignore_for_file: avoid_print
import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/features/chat/data/services/chat_api_service.dart';
import 'package:xiuxian_app/features/chat/presentation/bloc/chat_detail_bloc.dart';
import 'package:xiuxian_app/core/network/ws_client.dart';

// ============ Mocks (top-level) ============

/// WsClient mock — implements the methods we actually use and forwards
/// the rest to a no-op via noSuchMethod. This avoids signature drift.
class _MockWsClient implements WsClient {
  final StreamController<WsEvent> _ctrl = StreamController<WsEvent>.broadcast();
  bool _connected = false;

  @override
  Stream<WsEvent> get events => _ctrl.stream;

  @override
  bool get isConnected => _connected;

  @override
  noSuchMethod(Invocation invocation) {
    // Forward all unimplemented calls to a no-op
    final memberName = invocation.memberName.toString();
    if (memberName == 'connect' || memberName == 'stop' ||
        memberName == 'dispose' || memberName == 'forceReconnect' ||
        memberName == 'onAppPaused') {
      return Future<void>.value();
    }
    if (memberName == 'send' || memberName == 'retryMessage' ||
        memberName == 'sendChatMessage') {
      return Future<Map<String, dynamic>>.value({});
    }
    if (memberName == 'getStats') return <String, dynamic>{};
    if (memberName == 'logStats') return null;
    // void methods
    return null;
  }

  /// 测试辅助：模拟一个事件
  void emitEvent(WsEvent ev) => _ctrl.add(ev);
}

/// ChatApiService mock — getMessages and other methods used by bloc
class _MockChatApiService implements ChatApiService {
  final List<ChatMessage> messages;
  final Exception? error;

  _MockChatApiService({this.messages = const [], this.error});

  @override
  Future<List<ChatMessage>> getMessages(String roomId, {int limit = 50, String? before}) async {
    if (error != null) throw error!;
    return messages;
  }

  @override
  noSuchMethod(Invocation invocation) {
    // 兜底返回
    final memberName = invocation.memberName.toString();
    if (memberName == 'getRooms' || memberName.startsWith('get')) {
      return Future.value(<dynamic>[]);
    }
    if (memberName == 'sendMessage' || memberName == 'createPrivateRoom' ||
        memberName == 'createGroupRoom' || memberName == 'editMessage' ||
        memberName == 'getGroupMembers') {
      return Future.value(ChatMessage.fromJson({
        'id': 'm',
        'room_id': 'r',
        'sender_id': 'u',
        'content': '',
        'type': 'text',
        'is_system': 0,
        'created_at': '2026-07-01T10:00:00Z',
      }));
    }
    return Future.value(null);
  }
}

ChatMessage _msg(String id, String content, {String createdAt = '2026-07-01T10:00:00Z'}) {
  return ChatMessage.fromJson({
    'id': id,
    'room_id': 'r1',
    'sender_id': 'u1',
    'content': content,
    'type': 'text',
    'is_system': 0,
    'created_at': createdAt,
    'sender_name': 'alice',
  });
}

// ============ Original JSON parsing tests ============

void main() {
  group('ChatMessage — JSON Parsing', () {
    test('parses text message correctly', () {
      final json = {
        'id': 'm1',
        'room_id': 'r1',
        'sender_id': 'u1',
        'content': 'hello',
        'type': 'text',
        'is_system': 0,
        'created_at': '2026-07-01T10:00:00Z',
        'sender_name': 'alice',
      };

      final msg = ChatMessage.fromJson(json);
      expect(msg.id, 'm1');
      expect(msg.roomId, 'r1');
      expect(msg.senderId, 'u1');
      expect(msg.content, 'hello');
      expect(msg.type, 'text');
      expect(msg.isSystem, false);
      expect(msg.senderName, 'alice');
    });

    test('parses image message', () {
      final json = {
        'id': 'm2',
        'room_id': 'r1',
        'sender_id': 'u1',
        'content': '',
        'type': 'image',
        'is_system': 0,
        'created_at': '2026-07-01T10:00:00Z',
        'media_url': 'https://example.com/image.png',
      };

      final msg = ChatMessage.fromJson(json);
      expect(msg.type, 'image');
      expect(msg.mediaUrl, 'https://example.com/image.png');
    });

    test('parses media_meta map', () {
      final json = {
        'id': 'm3',
        'room_id': 'r1',
        'sender_id': 'u1',
        'content': '',
        'type': 'image',
        'is_system': 0,
        'created_at': '2026-07-01T10:00:00Z',
        'media_url': 'https://example.com/image.png',
        'media_meta': {
          'width': 800,
          'height': 600,
          'size_kb': 256,
        },
      };

      final msg = ChatMessage.fromJson(json);
      expect(msg.mediaMeta, isNotNull);
      expect(msg.mediaMeta!['width'], 800);
      expect(msg.mediaMeta!['height'], 600);
    });
  });

  group('ChatRoom — JSON Parsing', () {
    test('parses private room', () {
      final json = {
        'id': 'r1',
        'type': 'private',
        'name': 'alice',
        'avatar': 'https://example.com/a.png',
        'last_message': 'hi',
        'last_message_at': '2026-07-01T10:00:00Z',
        'unread_count': 3,
      };

      final room = ChatRoom.fromJson(json);
      expect(room.id, 'r1');
      expect(room.type, 'private');
      expect(room.unreadCount, 3);
    });
  });

  // ============ T2.9: BLoC state transition tests ============

  group('T2.9 — ChatDetailBloc state transitions', () {
    test('初始状态为 ChatDetailInitial', () {
      final ws = _MockWsClient();
      final api = _MockChatApiService();
      final bloc = ChatDetailBloc(apiService: api, wsClient: ws);
      expect(bloc.state, isA<ChatDetailInitial>());
      bloc.close();
    });

    test('LoadMessages 成功后 emit ChatDetailLoaded', () async {
      final ws = _MockWsClient();
      final api = _MockChatApiService(messages: [
        _msg('m1', 'hi'),
        _msg('m2', 'hello', createdAt: '2026-07-01T10:01:00Z'),
      ]);
      final bloc = ChatDetailBloc(apiService: api, wsClient: ws);

      final emitted = <ChatDetailState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadMessages('r1'));

      await Future.delayed(const Duration(milliseconds: 50));
      await sub.cancel();
      await bloc.close();

      final loaded = emitted.whereType<ChatDetailLoaded>().toList();
      expect(loaded, isNotEmpty);
      expect(loaded.last.messages.length, 2);
      expect(loaded.last.messages.first.content, 'hi');
      expect(loaded.last.messages.last.content, 'hello');
    });

    test('LoadMessages 服务端失败且无缓存时 emit Error', () async {
      final ws = _MockWsClient();
      final api = _MockChatApiService(error: Exception('network'));
      final bloc = ChatDetailBloc(apiService: api, wsClient: ws);

      final emitted = <ChatDetailState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadMessages('r1'));

      await Future.delayed(const Duration(milliseconds: 50));
      await sub.cancel();
      await bloc.close();

      final errors = emitted.whereType<ChatDetailError>().toList();
      expect(errors, isNotEmpty);
    });

    test('WsMessageReceived 追加到消息列表', () async {
      final ws = _MockWsClient();
      final api = _MockChatApiService(messages: [_msg('m1', 'existing')]);
      final bloc = ChatDetailBloc(apiService: api, wsClient: ws);
      bloc.startListening('r1');

      final emitted = <ChatDetailState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadMessages('r1'));
      await Future.delayed(const Duration(milliseconds: 50));

      ws.emitEvent(MessageReceived(
        roomId: 'r1',
        message: ChatMessageData(
          id: 'm-new',
          roomId: 'r1',
          senderId: 'u2',
          content: 'new message',
          type: 'text',
          createdAt: '2026-07-01T10:02:00Z',
        ),
      ));

      await Future.delayed(const Duration(milliseconds: 50));
      await sub.cancel();
      await bloc.close();

      final loaded = emitted.whereType<ChatDetailLoaded>().toList();
      expect(loaded.last.messages.any((m) => m.id == 'm-new'), isTrue);
    });

    test('WsMessageReceived 去重：相同 id 不重复添加', () async {
      final ws = _MockWsClient();
      final api = _MockChatApiService(messages: [_msg('m1', 'dup')]);
      final bloc = ChatDetailBloc(apiService: api, wsClient: ws);
      bloc.startListening('r1');

      final emitted = <ChatDetailState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadMessages('r1'));
      await Future.delayed(const Duration(milliseconds: 50));

      ws.emitEvent(MessageReceived(
        roomId: 'r1',
        message: ChatMessageData(
          id: 'm1',
          roomId: 'r1',
          senderId: 'u1',
          content: 'dup',
          type: 'text',
          createdAt: '2026-07-01T10:00:00Z',
        ),
      ));
      await Future.delayed(const Duration(milliseconds: 50));
      await sub.cancel();
      await bloc.close();

      final loaded = emitted.whereType<ChatDetailLoaded>().toList();
      final dupCount = loaded.last.messages.where((m) => m.id == 'm1').length;
      expect(dupCount, 1);
    });

    test('WsMessageUpdated conflict=true 设置 error 字段（T1.3）', () async {
      final ws = _MockWsClient();
      final api = _MockChatApiService(messages: [_msg('m1', 'old')]);
      final bloc = ChatDetailBloc(apiService: api, wsClient: ws);
      bloc.startListening('r1');

      final emitted = <ChatDetailState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadMessages('r1'));
      await Future.delayed(const Duration(milliseconds: 50));

      ws.emitEvent(MessageUpdated(
        roomId: 'r1',
        messageId: 'm1',
        message: ChatMessageData(
          id: 'm1',
          roomId: 'r1',
          senderId: 'u1',
          content: 'server version',
          type: 'text',
          createdAt: '2026-07-01T10:00:00Z',
        ),
        conflict: true,
        reason: '服务端版本更新',
      ));
      await Future.delayed(const Duration(milliseconds: 50));
      await sub.cancel();
      await bloc.close();

      final loaded = emitted.whereType<ChatDetailLoaded>().toList();
      expect(loaded.last.messages.first.content, 'server version');
      expect(loaded.last.error, '服务端版本更新');
    });

    test('WsUserJoined/WsUserLeft 维护 onlineUserIds', () async {
      final ws = _MockWsClient();
      final api = _MockChatApiService();
      final bloc = ChatDetailBloc(apiService: api, wsClient: ws);
      bloc.startListening('r1');

      final emitted = <ChatDetailState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadMessages('r1'));
      await Future.delayed(const Duration(milliseconds: 50));

      ws.emitEvent(UserJoinedRoom(roomId: 'r1', userId: 'u-online', nickname: 'Alice'));
      await Future.delayed(const Duration(milliseconds: 30));

      ws.emitEvent(UserLeftRoom(roomId: 'r1', userId: 'u-online', nickname: 'Alice'));
      await Future.delayed(const Duration(milliseconds: 30));

      await sub.cancel();
      await bloc.close();

      final loaded = emitted.whereType<ChatDetailLoaded>().toList();
      expect(loaded.last.onlineUserIds.contains('u-online'), isFalse);
    });

    test('EditMessage 事件触发 wsClient.editMessage 不抛错（T1.3 wire-up）', () async {
      final ws = _MockWsClient();
      final api = _MockChatApiService(messages: [_msg('m1', 'original')]);
      final bloc = ChatDetailBloc(apiService: api, wsClient: ws);
      bloc.startListening('r1');

      final sub = bloc.stream.listen((_) {});
      bloc.add(const LoadMessages('r1'));
      await Future.delayed(const Duration(milliseconds: 50));

      ws.emitEvent(MessageUpdated(
        roomId: 'r1',
        messageId: 'm1',
        message: ChatMessageData(
          id: 'm1',
          roomId: 'r1',
          senderId: 'u1',
          content: 'first edit',
          type: 'text',
          createdAt: '2026-07-01T10:00:00Z',
          editedAt: '2026-07-01T10:05:00Z',
        ),
      ));
      await Future.delayed(const Duration(milliseconds: 50));

      bloc.add(const EditMessage(roomId: 'r1', messageId: 'm1', newContent: 'second edit'));
      await Future.delayed(const Duration(milliseconds: 50));

      await sub.cancel();
      await bloc.close();
    });
  });
}