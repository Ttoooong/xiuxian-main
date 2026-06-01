import '../../../../core/network/api_client.dart';
import '../models/task_model.dart';

class TaskApiService {
  final ApiClient _apiClient;

  TaskApiService(this._apiClient);

  /// 获取每日任务
  Future<List<GameTask>> getDailyTasks() async {
    final response = await _apiClient.get('/tasks/daily');
    final data = response.data['data'] as List;
    return data.map((e) => GameTask.fromJson(e)).toList();
  }

  /// 获取每周任务
  Future<List<GameTask>> getWeeklyTasks() async {
    final response = await _apiClient.get('/tasks/weekly');
    final data = response.data['data'] as List;
    return data.map((e) => GameTask.fromJson(e)).toList();
  }

  /// 获取每月任务
  Future<List<GameTask>> getMonthlyTasks() async {
    final response = await _apiClient.get('/tasks/monthly');
    final data = response.data['data'] as List;
    return data.map((e) => GameTask.fromJson(e)).toList();
  }

  /// 领取任务奖励
  Future<Map<String, dynamic>> claimTaskReward(String taskId) async {
    final response = await _apiClient.post('/tasks/$taskId/claim');
    return response.data as Map<String, dynamic>;
  }

  /// 获取用户成就
  Future<List<UserAchievement>> getUserAchievements() async {
    final response = await _apiClient.get('/tasks/achievements/mine');
    final data = response.data['data'] as List;
    return data.map((e) => UserAchievement.fromJson(e)).toList();
  }

  /// 领取成就奖励
  Future<Map<String, dynamic>> claimAchievementReward(String achievementId) async {
    final response = await _apiClient.post('/tasks/achievements/$achievementId/claim');
    return response.data as Map<String, dynamic>;
  }
}
