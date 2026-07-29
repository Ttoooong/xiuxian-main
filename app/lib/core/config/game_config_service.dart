import '../network/api_client.dart';

/// 游戏配置服务
///
/// 从服务器获取游戏常量配置，本地缓存避免重复请求。
class GameConfigService {
  final ApiClient _apiClient;

  int _stepGoal = 10000;
  int _trialSkipCostCopper = 2000;
  int _leaderboardLimit = 100;
  bool _loaded = false;

  GameConfigService(this._apiClient);

  int get stepGoal => _stepGoal;
  int get trialSkipCostCopper => _trialSkipCostCopper;
  int get leaderboardLimit => _leaderboardLimit;
  bool get isLoaded => _loaded;

  /// 从服务器加载配置
  Future<void> load() async {
    try {
      final response = await _apiClient.get('/config');
      final data = response.data['data'] as Map<String, dynamic>;
      _stepGoal = data['stepGoal'] as int? ?? 10000;
      _trialSkipCostCopper = data['trialSkipCostCopper'] as int? ?? 2000;
      _leaderboardLimit = data['leaderboardLimit'] as int? ?? 100;
      _loaded = true;
    } catch (_) {
      // 加载失败使用默认值
    }
  }
}
