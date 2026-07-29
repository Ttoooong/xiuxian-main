import '../network/api_client.dart';

/// 埋点事件名常量
class AnalyticsEvents {
  static const String register = 'user_register';
  static const String login = 'user_login';
  static const String checkin = 'user_checkin';
  static const String realmBreakthrough = 'realm_breakthrough';
  static const String heavenTrial = 'heaven_trial';
  static const String purchaseVip = 'purchase_vip';
  static const String purchasePill = 'purchase_pill';
  static const String share = 'share';
  static const String invite = 'invite';
  static const String viewPage = 'view_page';
  static const String healthSync = 'health_sync';
}

/// 埋点服务
///
/// 默认通过 HTTP 上报到后端 /analytics/event。
/// 可替换为第三方 SDK（神策、友盟等）。
class AnalyticsService {
  final ApiClient _apiClient;
  final bool _enabled;

  /// 第三方 SDK 钩子（可选）
  void Function(String event, Map<String, dynamic>? params)? onTrack;

  AnalyticsService(this._apiClient, {bool enabled = true}) : _enabled = enabled;

  /// 上报事件
  Future<void> track(String event, {Map<String, dynamic>? params}) async {
    if (!_enabled) return;

    // 第三方 SDK 钩子
    onTrack?.call(event, params);

    try {
      await _apiClient.post('/analytics/event', data: {
        'event': event,
        'params': params ?? {},
        'timestamp': DateTime.now().toIso8601String(),
      });
    } catch (_) {
      // 埋点失败不应影响主流程
    }
  }
}