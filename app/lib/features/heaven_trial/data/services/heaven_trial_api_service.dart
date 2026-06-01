import '../../../../core/network/api_client.dart';
import '../models/trial_model.dart';

/// 天劫 API 服务
class HeavenTrialApiService {
  final ApiClient _apiClient;

  HeavenTrialApiService(this._apiClient);

  /// 获取可用的天劫
  Future<List<HeavenTrial>> getAvailableTrials() async {
    final response = await _apiClient.get('/heaven-trial/available');
    final data = response.data['data'] as List;
    return data.map((e) => HeavenTrial.fromJson(e)).toList();
  }

  /// 获取当前进行中的天劫
  Future<HeavenTrial?> getActiveTrial() async {
    final response = await _apiClient.get('/heaven-trial/active/current');
    final data = response.data['data'];
    if (data == null) return null;
    return HeavenTrial.fromJson(data as Map<String, dynamic>);
  }

  /// 获取天劫历史
  Future<List<TrialHistory>> getTrialHistory({int limit = 10}) async {
    final response = await _apiClient.get(
      '/heaven-trial/history/list',
      queryParameters: {'limit': limit},
    );
    final data = response.data['data'] as List;
    return data.map((e) => TrialHistory.fromJson(e)).toList();
  }

  /// 创建天劫
  Future<Map<String, dynamic>> createTrial(String trialTypeId) async {
    final response = await _apiClient.post(
      '/heaven-trial/create',
      data: {'trial_type_id': trialTypeId},
    );
    return response.data as Map<String, dynamic>;
  }

  /// 开始渡劫
  Future<Map<String, dynamic>> startTrial(String trialId) async {
    final response = await _apiClient.post('/heaven-trial/$trialId/start');
    return response.data as Map<String, dynamic>;
  }

  /// 执行天劫行动
  Future<Map<String, dynamic>> executeAction(String trialId, String action) async {
    final response = await _apiClient.post(
      '/heaven-trial/$trialId/action',
      data: {'action': action},
    );
    return response.data as Map<String, dynamic>;
  }

  /// 跳过天劫
  Future<Map<String, dynamic>> skipTrial(String trialId, {int copperCost = 2000}) async {
    final response = await _apiClient.post(
      '/heaven-trial/$trialId/skip',
      data: {'copper_cost': copperCost},
    );
    return response.data as Map<String, dynamic>;
  }

  /// 获取天劫统计
  Future<TrialStats> getTrialStats() async {
    final response = await _apiClient.get('/heaven-trial/stats/summary');
    return TrialStats.fromJson(response.data['data'] as Map<String, dynamic>);
  }
}
