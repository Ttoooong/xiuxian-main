// ignore_for_file: avoid_print
import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/features/notification/data/services/notification_api_service.dart';
import 'package:xiuxian_app/features/notification/presentation/bloc/notification_bloc.dart';
import 'package:xiuxian_app/core/network/ws_client.dart';

// ============ Mocks ============

class _MockWsClient implements WsClient {
  final StreamController<WsEvent> _ctrl = StreamController<WsEvent>.broadcast();

  @override
  Stream<WsEvent> get events => _ctrl.stream;

  @override
  bool get isConnected => false;

  @override
  noSuchMethod(Invocation invocation) {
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
    return null;
  }

  void emitEvent(WsEvent ev) => _ctrl.add(ev);
}

class _MockNotificationApi implements NotificationApiService {
  final List<AppNotification> notifications;
  final Exception? error;
  int getUnreadCountByCategoryCallCount = 0;

  _MockNotificationApi({this.notifications = const [], this.error});

  @override
  Future<NotificationListResult> getNotifications({int limit = 20, int offset = 0, String? category}) async {
    if (error != null) throw error!;
    final unread = notifications.where((n) => !n.isRead).length;
    return NotificationListResult(notifications: notifications, unreadCount: unread);
  }

  @override
  Future<Map<String, int>> getUnreadCountByCategory() async {
    getUnreadCountByCategoryCallCount++;
    final result = <String, int>{'all': 0};
    for (final n in notifications) {
      if (!n.isRead) {
        final cat = n.type; // AppNotification 没有 category 字段，用 type 代替
        result[cat] = (result[cat] ?? 0) + 1;
        result['all'] = (result['all'] ?? 0) + 1;
      }
    }
    return result;
  }

  @override
  noSuchMethod(Invocation invocation) {
    final memberName = invocation.memberName.toString();
    if (memberName == 'markAsRead' || memberName == 'markAllAsRead' ||
        memberName == 'deleteNotification' || memberName == 'getUnreadCount') {
      return Future.value(null);
    }
    return Future.value(null);
  }
}

AppNotification _notif(String id, {String type = 'system', String category = 'system', int isRead = 0}) {
  return AppNotification.fromJson({
    'id': id,
    'type': type,
    'title': 'Title $id',
    'content': 'Content $id',
    'data': <String, dynamic>{},
    'is_read': isRead,
    'created_at': '2026-07-01T10:00:00Z',
    'category': category,
  });
}

void main() {
  group('AppNotification — JSON Parsing', () {
    test('parses standard notification', () {
      final json = {
        'id': 'n1',
        'type': 'friend_request',
        'title': '好友请求',
        'content': 'alice 想加你为好友',
        'data': {'user_id': 'u2'},
        'is_read': 0,
        'created_at': '2026-07-01T10:00:00Z',
      };

      final notif = AppNotification.fromJson(json);
      expect(notif.id, 'n1');
      expect(notif.type, 'friend_request');
      expect(notif.title, '好友请求');
      expect(notif.isRead, false);
      expect(notif.data?['user_id'], 'u2');
    });

    test('treats is_read=1 as read', () {
      final json = {
        'id': 'n2',
        'type': 'system',
        'title': '系统通知',
        'is_read': 1,
        'created_at': '2026-07-01T10:00:00Z',
      };
      final notif = AppNotification.fromJson(json);
      expect(notif.isRead, true);
    });

    test('handles missing optional fields', () {
      final json = {
        'id': 'n3',
        'type': 'system',
        'title': 'Test',
        'is_read': 0,
        'created_at': '2026-07-01T10:00:00Z',
      };
      final notif = AppNotification.fromJson(json);
      expect(notif.content, isNull);
      expect(notif.data, isNull);
    });

    test('parses data field when it is a JSON string', () {
      final json = {
        'id': 'n4',
        'type': 'gift',
        'title': '收到礼物',
        'data': '{"item_id":"i1","from":"u2"}',
        'is_read': 0,
        'created_at': '2026-07-01T10:00:00Z',
      };
      final notif = AppNotification.fromJson(json);
      expect(notif.data, isNotNull);
      expect(notif.data?['item_id'], 'i1');
    });

    test('handles invalid JSON string in data field', () {
      final json = {
        'id': 'n5',
        'type': 'system',
        'title': 'Test',
        'data': 'not-json',
        'is_read': 0,
        'created_at': '2026-07-01T10:00:00Z',
      };
      final notif = AppNotification.fromJson(json);
      expect(notif.data, isNull);
    });

    test('handles missing is_read as unread', () {
      final json = {
        'id': 'n6',
        'type': 'system',
        'title': 'Test',
        'created_at': '2026-07-01T10:00:00Z',
      };
      final notif = AppNotification.fromJson(json);
      expect(notif.isRead, false);
    });

    test('handles boolean is_read', () {
      final json = {
        'id': 'n7',
        'type': 'system',
        'title': 'Test',
        'is_read': true,
        'created_at': '2026-07-01T10:00:00Z',
      };
      final notif = AppNotification.fromJson(json);
      expect(notif.isRead, true);
    });

    test('handles string is_read', () {
      final json = {
        'id': 'n8',
        'type': 'system',
        'title': 'Test',
        'is_read': '1',
        'created_at': '2026-07-01T10:00:00Z',
      };
      final notif = AppNotification.fromJson(json);
      expect(notif.isRead, true);
    });

    test('defaults type to system when missing', () {
      final json = {
        'id': 'n9',
        'title': 'Test',
        'is_read': 0,
        'created_at': '2026-07-01T10:00:00Z',
      };
      final notif = AppNotification.fromJson(json);
      expect(notif.type, 'system');
    });

    test('handles null values gracefully', () {
      final json = {
        'id': null,
        'type': null,
        'title': null,
        'is_read': null,
        'created_at': null,
      };
      final notif = AppNotification.fromJson(json);
      expect(notif.id, '');
      expect(notif.type, 'system');
      expect(notif.title, '');
      expect(notif.isRead, false);
      expect(notif.createdAt, '');
    });
  });

  // ============ T2.10: NotificationBloc state transition tests ============

  group('T2.10 — NotificationBloc state transitions', () {
    test('初始状态为 NotificationInitial', () {
      final ws = _MockWsClient();
      final api = _MockNotificationApi();
      final bloc = NotificationBloc(apiService: api, wsClient: ws);
      expect(bloc.state, isA<NotificationInitial>());
      bloc.close();
    });

    test('LoadNotifications 成功后 emit NotificationLoaded', () async {
      final ws = _MockWsClient();
      final api = _MockNotificationApi(notifications: [
        _notif('n1'),
        _notif('n2', type: 'friend_request'),
      ]);
      final bloc = NotificationBloc(apiService: api, wsClient: ws);

      final emitted = <NotificationState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadNotifications());

      await Future.delayed(const Duration(milliseconds: 50));
      await sub.cancel();
      await bloc.close();

      final loaded = emitted.whereType<NotificationLoaded>().toList();
      expect(loaded, isNotEmpty);
      expect(loaded.last.notifications.length, 2);
    });

    test('LoadNotifications 失败且无缓存时 emit Error', () async {
      final ws = _MockWsClient();
      final api = _MockNotificationApi(error: Exception('network'));
      final bloc = NotificationBloc(apiService: api, wsClient: ws);

      final emitted = <NotificationState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadNotifications());

      await Future.delayed(const Duration(milliseconds: 50));
      await sub.cancel();
      await bloc.close();

      final errors = emitted.whereType<NotificationError>().toList();
      expect(errors, isNotEmpty);
    });

    test('WsNotificationReceived 触发 RefreshUnreadCount 增加未读', () async {
      final ws = _MockWsClient();
      final api = _MockNotificationApi(notifications: [_notif('n1', isRead: 1)]);
      final bloc = NotificationBloc(apiService: api, wsClient: ws);
      bloc.startListening();

      final emitted = <NotificationState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadNotifications());
      await Future.delayed(const Duration(milliseconds: 50));
      final callsBeforeWs = api.getUnreadCountByCategoryCallCount;

      // 模拟 WS 推送新通知
      ws.emitEvent(NotificationReceived({
        'id': 'n2',
        'type': 'system',
        'title': 'New Notification',
        'content': 'Real-time update',
        'is_read': 0,
        'created_at': '2026-07-01T10:01:00Z',
        'category': 'system',
      }));

      await Future.delayed(const Duration(milliseconds: 100));
      await sub.cancel();
      await bloc.close();

      final callsAfterWs = api.getUnreadCountByCategoryCallCount;
      // 注：当前 bloc 实现只在收到 WS 时触发 RefreshUnreadCount（不直接 append 列表），
      // 故验证 WS 推送后 getUnreadCountByCategory 被再次调用（说明 RefreshUnreadCount 触发）
      expect(callsAfterWs, greaterThan(callsBeforeWs));
      final loaded = emitted.whereType<NotificationLoaded>().toList();
      expect(loaded, isNotEmpty);
    });

    test('MarkNotificationRead 标记已读', () async {
      final ws = _MockWsClient();
      final api = _MockNotificationApi(notifications: [_notif('n1')]);
      final bloc = NotificationBloc(apiService: api, wsClient: ws);

      final emitted = <NotificationState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadNotifications());
      await Future.delayed(const Duration(milliseconds: 50));

      bloc.add(const MarkNotificationRead('n1'));
      await Future.delayed(const Duration(milliseconds: 50));

      await sub.cancel();
      await bloc.close();

      final loaded = emitted.whereType<NotificationLoaded>().toList();
      final last = loaded.last;
      final n1 = last.notifications.firstWhere((n) => n.id == 'n1');
      expect(n1.isRead, isTrue);
    });

    test('SwitchNotificationCategory 切换 category', () async {
      final ws = _MockWsClient();
      final api = _MockNotificationApi(notifications: [_notif('n1', category: 'system')]);
      final bloc = NotificationBloc(apiService: api, wsClient: ws);

      final emitted = <NotificationState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadNotifications());
      await Future.delayed(const Duration(milliseconds: 50));

      bloc.add(const SwitchNotificationCategory('friend_request'));
      await Future.delayed(const Duration(milliseconds: 50));

      await sub.cancel();
      await bloc.close();

      final loaded = emitted.whereType<NotificationLoaded>().toList();
      // 最后一个 loaded 状态应当反映 category 切换
      expect(loaded.last.selectedCategory, 'friend_request');
    });

    test('DeleteNotification 删除通知', () async {
      final ws = _MockWsClient();
      final api = _MockNotificationApi(notifications: [
        _notif('n1'),
        _notif('n2'),
      ]);
      final bloc = NotificationBloc(apiService: api, wsClient: ws);

      final emitted = <NotificationState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadNotifications());
      await Future.delayed(const Duration(milliseconds: 50));

      bloc.add(const DeleteNotification('n1'));
      await Future.delayed(const Duration(milliseconds: 50));

      await sub.cancel();
      await bloc.close();

      final loaded = emitted.whereType<NotificationLoaded>().toList();
      final last = loaded.last;
      expect(last.notifications.any((n) => n.id == 'n1'), isFalse);
      expect(last.notifications.any((n) => n.id == 'n2'), isTrue);
    });

    test('DND 感知：MarkAllNotificationsRead 全部已读（T0 关联）', () async {
      final ws = _MockWsClient();
      final api = _MockNotificationApi(notifications: [
        _notif('n1'),
        _notif('n2'),
      ]);
      final bloc = NotificationBloc(apiService: api, wsClient: ws);

      final emitted = <NotificationState>[];
      final sub = bloc.stream.listen(emitted.add);
      bloc.add(const LoadNotifications());
      await Future.delayed(const Duration(milliseconds: 50));

      bloc.add(const MarkAllNotificationsRead());
      await Future.delayed(const Duration(milliseconds: 50));

      await sub.cancel();
      await bloc.close();

      final loaded = emitted.whereType<NotificationLoaded>().toList();
      final last = loaded.last;
      expect(last.totalUnread, 0);
      expect(last.notifications.every((n) => n.isRead), isTrue);
    });
  });
}