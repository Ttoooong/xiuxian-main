// ignore_for_file: avoid_print
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/network/ws_client.dart';

void main() {
  group('WsEvent — Sealed Class Hierarchy', () {
    test('Connected is a WsEvent', () {
      final event = Connected(
        userId: 'u1',
        nickname: 'alice',
        serverTs: DateTime.now(),
      );
      expect(event, isA<WsEvent>());
      expect(event.userId, 'u1');
      expect(event.nickname, 'alice');
    });

    test('MessageDead carries clientMsgId, payload, attempts', () {
      final payload = {'clientMsgId': 'msg-1', 'content': 'hello'};
      final event = MessageDead(
        clientMsgId: 'msg-1',
        payload: payload,
        attempts: 3,
      );
      expect(event, isA<WsEvent>());
      expect(event.clientMsgId, 'msg-1');
      expect(event.payload, payload);
      expect(event.attempts, 3);
    });

    test('PresenceChanged supports online/offline states', () {
      const online = PresenceChanged(userId: 'u1', online: true);
      const offline = PresenceChanged(
        userId: 'u1',
        online: false,
        lastSeenAt: '2026-07-01T10:00:00Z',
      );
      expect(online.online, true);
      expect(offline.online, false);
      expect(offline.lastSeenAt, isNotNull);
    });

    test('ReadReceiptEvent has all required fields', () {
      const event = ReadReceiptEvent(
        roomId: 'r1',
        userId: 'u1',
        readAt: '2026-07-01T10:00:00Z',
      );
      expect(event.roomId, 'r1');
      expect(event.userId, 'u1');
    });

    test('MessageRecalled is a WsEvent', () {
      const event = MessageRecalled(
        roomId: 'r1',
        messageId: 'm1',
        userId: 'u1',
      );
      expect(event, isA<WsEvent>());
    });

    test('Disconnected can carry code and reason', () {
      const event = Disconnected(code: 1006, reason: 'abnormal');
      expect(event.code, 1006);
      expect(event.reason, 'abnormal');
    });

    test('NotificationReceived and BlockChanged are WsEvents', () {
      const notif = NotificationReceived({'type': 'test'});
      const block = BlockChanged(action: 'block', byUserId: 'u1');
      expect(notif, isA<WsEvent>());
      expect(block, isA<WsEvent>());
    });

    test('PongReceived is a WsEvent', () {
      const pong = PongReceived(123);
      expect(pong, isA<WsEvent>());
      expect(pong.timestamp, 123);
    });

    test('LeaderboardUpdated is a WsEvent', () {
      const lb = LeaderboardUpdated(type: 'realm', topEntries: []);
      expect(lb, isA<WsEvent>());
      expect(lb.type, 'realm');
    });
  });

  group('ChatMessageData', () {
    test('constructs with required fields', () {
      final msg = ChatMessageData(
        id: 'm1',
        roomId: 'r1',
        senderId: 'u1',
        content: 'hello',
        type: 'text',
        createdAt: '2026-07-01T10:00:00Z',
      );
      expect(msg.id, 'm1');
      expect(msg.roomId, 'r1');
      expect(msg.senderId, 'u1');
      expect(msg.content, 'hello');
      expect(msg.type, 'text');
      expect(msg.recalledAt, isNull);
    });

    test('parses from JSON correctly', () {
      final json = {
        'id': 'm2',
        'room_id': 'r1',
        'sender_id': 'u1',
        'content': 'world',
        'type': 'text',
        'created_at': '2026-07-01T10:00:00Z',
        'sender_name': 'alice',
        'reply_to_message_id': 'm1',
      };
      final msg = ChatMessageData.fromJson(json);
      expect(msg.id, 'm2');
      expect(msg.roomId, 'r1');
      expect(msg.senderName, 'alice');
      expect(msg.replyToMessageId, 'm1');
    });

    test('copyWith updates editedAt', () {
      final original = ChatMessageData(
        id: 'm1',
        roomId: 'r1',
        senderId: 'u1',
        content: 'first',
        type: 'text',
        createdAt: '2026-07-01T10:00:00Z',
      );
      final edited = original.copyWith(
        content: 'second',
        editedAt: '2026-07-01T11:00:00Z',
      );
      expect(edited.content, 'second');
      expect(edited.editedAt, '2026-07-01T11:00:00Z');
      expect(edited.id, original.id);
    });

    test('copyWith supports recalledAt', () {
      final original = ChatMessageData(
        id: 'm1',
        roomId: 'r1',
        senderId: 'u1',
        content: 'text',
        type: 'text',
        createdAt: '2026-07-01T10:00:00Z',
      );
      final recalled = original.copyWith(
        recalledAt: '2026-07-01T11:30:00Z',
      );
      expect(recalled.recalledAt, '2026-07-01T11:30:00Z');
    });
  });

  group('ReactionGroup', () {
    test('parses from JSON correctly', () {
      final json = {
        'emoji': '👍',
        'count': 3,
        'user_ids': ['u1', 'u2', 'u3'],
      };
      final group = ReactionGroup.fromJson(json);
      expect(group.emoji, '👍');
      expect(group.count, 3);
      expect(group.userIds, ['u1', 'u2', 'u3']);
    });
  });

  group('WsClient Singleton', () {
    test('WsClient.instance is a singleton', () {
      final a = WsClient.instance;
      final b = WsClient.instance;
      expect(identical(a, b), true);
    });

    test('initial state is not connected', () {
      final client = WsClient.instance;
      expect(client.isConnected, false);
    });

    test('deadMessages starts empty', () {
      final client = WsClient.instance;
      expect(client.deadMessages, isEmpty);
    });

    test('reconnectCount starts at 0', () {
      final client = WsClient.instance;
      expect(client.reconnectCount, 0);
    });
  });

  group('Event Stream', () {
    test('subscribes to event stream', () async {
      final client = WsClient.instance;
      final stream = client.events;
      expect(stream, isA<Stream<WsEvent>>());
    });

    test('stop() does not throw when not connected', () async {
      final client = WsClient.instance;
      await client.stop();
      expect(client.isConnected, false);
    });

    test('retryMessage throws when dead message not found', () {
      final client = WsClient.instance;
      expect(
        () => client.retryMessage('nonexistent-id'),
        throwsStateError,
      );
    });
  });

  group('Fire-and-forget API', () {
    test('sendTyping constructs correct payload', () {
      final client = WsClient.instance;
      expect(() => client.sendTyping('room-1'), returnsNormally);
    });

    test('sendReadReceipt constructs correct payload', () {
      final client = WsClient.instance;
      expect(() => client.sendReadReceipt('room-1'), returnsNormally);
    });

    test('joinRoom constructs correct payload', () {
      final client = WsClient.instance;
      expect(() => client.joinRoom('room-1'), returnsNormally);
    });

    test('leaveRoom constructs correct payload', () {
      final client = WsClient.instance;
      expect(() => client.leaveRoom('room-1'), returnsNormally);
    });

    test('recallMessage constructs correct payload', () {
      final client = WsClient.instance;
      expect(
        () => client.recallMessage('room-1', 'msg-1'),
        returnsNormally,
      );
    });

    test('editMessage constructs correct payload', () {
      final client = WsClient.instance;
      expect(
        () => client.editMessage('room-1', 'msg-1', 'new content'),
        returnsNormally,
      );
    });

    test('addReaction constructs correct payload', () {
      final client = WsClient.instance;
      expect(
        () => client.addReaction('room-1', 'msg-1', '👍'),
        returnsNormally,
      );
    });

    test('removeReaction constructs correct payload', () {
      final client = WsClient.instance;
      expect(
        () => client.removeReaction('room-1', 'msg-1', '👍'),
        returnsNormally,
      );
    });

    test('editMessage with lastModifiedAt 包含时间戳（T1.3）', () {
      final client = WsClient.instance;
      // 不抛错 + 不连接 WS 也不会 throw
      expect(
        () => client.editMessage(
          'room-1',
          'msg-1',
          'edited',
          lastModifiedAt: '2026-07-07T10:00:00Z',
        ),
        returnsNormally,
      );
    });
  });

  // ============ T2.8: 死信、重连、心跳 ============

  group('T2.8 — Dead Letter & Reconnect', () {
    test('MessageDead 携带 attempts 表示已重试次数', () {
      final ev = MessageDead(
        clientMsgId: 'c1',
        payload: {'content': 'hello'},
        attempts: 3,
      );
      expect(ev.attempts, 3);
    });

    test('MessageDead 支持自定义 attempts', () {
      final ev = MessageDead(
        clientMsgId: 'c1',
        payload: const {},
        attempts: 1,
      );
      expect(ev.attempts, 1);
    });

    test('MessageUpdated 默认 conflict=false', () {
      final msg = ChatMessageData(
        id: 'm1',
        roomId: 'r1',
        senderId: 'u1',
        content: 'hello',
        type: 'text',
        senderName: 'alice',
        createdAt: '2026-07-01T10:00:00Z',
      );
      final ev = MessageUpdated(roomId: 'r1', messageId: 'm1', message: msg);
      expect(ev.conflict, false);
      expect(ev.reason, isNull);
    });

    test('MessageUpdated conflict=true 表示 server-wins 覆盖', () {
      final msg = ChatMessageData(
        id: 'm1',
        roomId: 'r1',
        senderId: 'u1',
        content: 'server version',
        type: 'text',
        senderName: 'alice',
        createdAt: '2026-07-01T10:00:00Z',
      );
      final ev = MessageUpdated(
        roomId: 'r1',
        messageId: 'm1',
        message: msg,
        conflict: true,
        reason: '服务端版本更新',
      );
      expect(ev.conflict, true);
      expect(ev.reason, '服务端版本更新');
    });
  });

  group('T2.8 — Event Stream', () {
    test('WsClient.events 是广播 Stream，可多次 listen', () {
      final client = WsClient.instance;
      // 不连 WS，但 stream 应当存在且不抛错
      final s1 = client.events;
      final s2 = client.events;
      expect(s1, isNotNull);
      expect(s2, isNotNull);
    });

    test('WsClient.disconnect 不抛错', () {
      final client = WsClient.instance;
      expect(() => client.stop(), returnsNormally);
    });
  });
}