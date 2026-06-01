import '../../../../core/network/api_client.dart';
import '../models/settings_model.dart';

/// 设置 API 服务
class SettingsApiService {
  final ApiClient _apiClient;

  SettingsApiService(this._apiClient);

  /// 获取设置
  Future<SettingsModel> getSettings() async {
    final response = await _apiClient.get('/settings');
    return SettingsModel.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  /// 更新设置
  Future<void> updateSettings(SettingsModel settings) async {
    await _apiClient.put('/settings', data: settings.toJson());
  }

  /// 重置设置
  Future<void> resetSettings() async {
    await _apiClient.post('/settings/reset');
  }
}
