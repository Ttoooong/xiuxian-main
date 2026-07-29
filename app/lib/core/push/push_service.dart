import 'dart:async';
import 'dart:convert';
import 'dart:io' show Platform;

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:permission_handler/permission_handler.dart';

import '../network/ws_client.dart';
import '../router/app_router.dart';
import '../../features/push/data/services/push_api_service.dart';

/// FCM 后台消息处理器（T5.2）
///
/// 必须是顶层函数并标注 vm:entry-point —— 后台/终止态时 Flutter 在独立 isolate
/// 唤起它。此处只做轻量处理（系统托盘通知由 FCM 通知通道自动展示），
/// 真正的深链导航在 App 回前台（onMessageOpenedApp）时执行。
@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  // 后台 isolate 无法访问 UI；仅打点。data-only 消息如需本地通知可在此扩展。
  debugPrint('[push] background message: ${message.messageId} ${message.data}');
}

/// 推送服务（T5.2 / T5.3 / T5.4）
///
/// 职责：
///   1. 申请通知权限（iOS + Android 13+ POST_NOTIFICATIONS）
///   2. 初始化 flutter_local_notifications + Android 通知 channel
///   3. 取 FCM token 并注册到后端；token 刷新自动重注册
///   4. 前台收到 FCM / WS 通知 → 弹本地通知
///   5. 点击通知 → 深链跳转（xiuxian://chat/{roomId} 或 data.roomId）
class PushService {
  PushService(this._api);

  final PushApiService _api;

  final FirebaseMessaging _fcm = FirebaseMessaging.instance;
  final FlutterLocalNotificationsPlugin _local =
      FlutterLocalNotificationsPlugin();

  static const AndroidNotificationChannel _channel = AndroidNotificationChannel(
    'xiuxian_default',
    '修真养生录通知',
    description: '聊天、天劫、好友与系统消息',
    importance: Importance.high,
  );

  StreamSubscription<RemoteMessage>? _onMessageSub;
  StreamSubscription<RemoteMessage>? _onOpenedSub;
  StreamSubscription<String>? _onTokenRefreshSub;
  StreamSubscription<WsEvent>? _wsSub;

  bool _initialized = false;
  bool _registered = false;
  int _localId = 0;

  /// 冷启动 + 每次登录后调用。多次调用安全（幂等）。
  Future<void> init() async {
    if (_initialized) {
      // 已初始化：仅确保 token 已注册（如登录态变化）
      await _syncToken();
      return;
    }
    _initialized = true;

    await _requestPermission();
    await _initLocalNotifications();

    // 前台消息 → 本地通知（前台时系统不自动展示 FCM 通知）
    _onMessageSub = FirebaseMessaging.onMessage.listen(_onForegroundMessage);
    // 后台点击 FCM 通知唤起 App
    _onOpenedSub =
        FirebaseMessaging.onMessageOpenedApp.listen(_onNotificationOpened);
    // token 刷新 → 重新注册
    _onTokenRefreshSub = _fcm.onTokenRefresh.listen((token) {
      _registered = false;
      unawaited(_registerToken(token));
    });
    // WS 站内通知 → 本地通知（T5.3）
    _wsSub = WsClient.instance.events.listen(_onWsEvent);

    // 终止态被通知点开而冷启动
    final initial = await _fcm.getInitialMessage();
    if (initial != null) {
      _routeFromData(initial.data);
    }

    await _syncToken();
  }

  /// 取 token 并注册（登录后有 JWT 才会成功；未登录时后端 401，静默重试于下次 init）。
  Future<void> _syncToken() async {
    if (_registered) return;
    try {
      final token = await _fcm.getToken();
      if (token != null && token.isNotEmpty) {
        await _registerToken(token);
      }
    } catch (e) {
      debugPrint('[push] getToken failed: $e');
    }
  }

  Future<void> _registerToken(String token) async {
    try {
      await _api.registerDevice(platform: _platform(), token: token);
      _registered = true;
      debugPrint('[push] device token registered (${_platform()})');
    } catch (e) {
      // 未登录（401）或网络错误：下次 init/登录时再试
      debugPrint('[push] register token failed: $e');
    }
  }

  /// 登出时注销当前设备 token，避免登出后仍被推送。
  Future<void> unregister() async {
    try {
      final token = await _fcm.getToken();
      if (token != null && token.isNotEmpty) {
        await _api.unregisterDevice(token);
      }
    } catch (e) {
      debugPrint('[push] unregister failed: $e');
    } finally {
      _registered = false;
    }
  }

  String _platform() {
    if (Platform.isIOS) return 'ios';
    if (Platform.isAndroid) return 'android';
    return 'web';
  }

  Future<void> _requestPermission() async {
    // iOS / macOS：走 FCM 权限弹窗
    await _fcm.requestPermission(alert: true, badge: true, sound: true);
    // Android 13+ (API 33)：需运行时 POST_NOTIFICATIONS
    if (Platform.isAndroid) {
      final status = await Permission.notification.status;
      if (!status.isGranted) {
        await Permission.notification.request();
      }
    }
    // 前台展示：iOS 允许横幅
    await _fcm.setForegroundNotificationPresentationOptions(
      alert: true,
      badge: true,
      sound: true,
    );
  }

  Future<void> _initLocalNotifications() async {
    const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
    const iosInit = DarwinInitializationSettings(
      requestAlertPermission: false, // 已由 FCM 申请
      requestBadgePermission: false,
      requestSoundPermission: false,
    );
    const settings =
        InitializationSettings(android: androidInit, iOS: iosInit);

    await _local.initialize(
      settings,
      onDidReceiveNotificationResponse: (response) {
        final payload = response.payload;
        if (payload != null && payload.isNotEmpty) {
          try {
            final data = jsonDecode(payload) as Map<String, dynamic>;
            _routeFromData(data);
          } catch (_) {/* 非 JSON payload：忽略 */}
        }
      },
    );

    // 创建 Android 通知 channel（重复创建幂等）
    await _local
        .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin>()
        ?.createNotificationChannel(_channel);
  }

  void _onForegroundMessage(RemoteMessage message) {
    final n = message.notification;
    final title = n?.title ?? message.data['title']?.toString() ?? '修真养生录';
    final body = n?.body ??
        message.data['body']?.toString() ??
        message.data['preview']?.toString() ??
        '';
    _showLocal(title: title, body: body, data: message.data);
  }

  void _onNotificationOpened(RemoteMessage message) {
    _routeFromData(message.data);
  }

  void _onWsEvent(WsEvent event) {
    // 站内实时通知同步弹本地通知（与 toast 互补：toast 仅前台可见）
    if (event is NotificationReceived) {
      final data = event.data;
      final title = data['title']?.toString() ?? '修真养生录';
      final body =
          data['body']?.toString() ?? data['preview']?.toString() ?? '';
      if (body.isEmpty && title.isEmpty) return;
      _showLocal(
        title: title,
        body: body,
        data: data.map((k, v) => MapEntry(k, v?.toString() ?? '')),
      );
    }
  }

  void _showLocal({
    required String title,
    required String body,
    required Map<String, dynamic> data,
  }) {
    final details = NotificationDetails(
      android: AndroidNotificationDetails(
        _channel.id,
        _channel.name,
        channelDescription: _channel.description,
        importance: Importance.high,
        priority: Priority.high,
      ),
      iOS: const DarwinNotificationDetails(),
    );
    _local.show(
      _localId++,
      title,
      body,
      details,
      payload: jsonEncode(data),
    );
  }

  /// 从通知 data 解析路由并跳转（T5.4）。
  ///
  /// 支持两种约定：
  ///   1. 显式 link：`data['link'] = 'xiuxian://chat/{roomId}'`
  ///   2. 结构化字段：`data['type']=='chat'` + `data['roomId']`
  void _routeFromData(Map<String, dynamic> data) {
    if (data.isEmpty) return;

    // 约定 1：自定义 scheme 深链
    final link = data['link']?.toString() ?? data['deep_link']?.toString();
    if (link != null && link.startsWith('xiuxian://')) {
      final uri = Uri.tryParse(link);
      if (uri != null && uri.host == 'chat' && uri.pathSegments.isNotEmpty) {
        navigateToChat(
          uri.pathSegments.first,
          roomName: uri.queryParameters['roomName'],
          peerId: uri.queryParameters['peerId'],
        );
        return;
      }
    }

    // 约定 2：结构化 data
    final type = data['type']?.toString();
    final roomId = data['roomId']?.toString() ?? data['room_id']?.toString();
    if ((type == 'chat' || type == 'message') &&
        roomId != null &&
        roomId.isNotEmpty) {
      navigateToChat(
        roomId,
        roomName: data['roomName']?.toString() ?? data['sender_name']?.toString(),
        peerId: data['peerId']?.toString() ?? data['peer_id']?.toString(),
      );
    }
  }

  void dispose() {
    _onMessageSub?.cancel();
    _onOpenedSub?.cancel();
    _onTokenRefreshSub?.cancel();
    _wsSub?.cancel();
  }
}
