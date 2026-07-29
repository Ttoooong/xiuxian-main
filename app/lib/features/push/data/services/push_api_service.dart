import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';

/// 推送设备注册 API（T5）
///
/// 后端契约（server/src/routes/push.routes.ts，均需登录）：
///   POST /push/register    body { platform: 'ios'|'android'|'web', device_token }
///   POST /push/unregister  body { device_token }
///   GET  /push/devices     列出本人设备
class PushApiService {
  final ApiClient _apiClient;

  PushApiService(this._apiClient);

  /// 注册/刷新当前设备的推送 token。幂等：后端按 device_token 唯一约束 upsert。
  Future<void> registerDevice({
    required String platform,
    required String token,
  }) async {
    await _apiClient.post(
      ApiConstants.pushRegister,
      data: {'platform': platform, 'device_token': token},
    );
  }

  /// 注销设备 token（登出/关闭推送时调用）。
  Future<void> unregisterDevice(String token) async {
    await _apiClient.post(
      ApiConstants.pushUnregister,
      data: {'device_token': token},
    );
  }
}
