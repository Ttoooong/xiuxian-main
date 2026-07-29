import '../../../../core/network/api_client.dart';
import '../../../auth/data/models/user_model.dart';

/// 境界 API 服务
class RealmApiService {
  final ApiClient _apiClient;

  RealmApiService(this._apiClient);

  /// 获取突破状态
  Future<BreakthroughStatus> getBreakthroughStatus() async {
    final response = await _apiClient.get('/realm/status');
    return BreakthroughStatus.fromJson(response.data['data']);
  }

  /// 开始突破
  Future<StartBreakthroughResult> startBreakthrough() async {
    final response = await _apiClient.post('/realm/breakthrough');
    return StartBreakthroughResult.fromJson(response.data);
  }

  /// 完成突破
  Future<CompleteBreakthroughResult> completeBreakthrough(String taskId) async {
    final response = await _apiClient.post('/realm/breakthrough/$taskId/complete');
    return CompleteBreakthroughResult.fromJson(response.data);
  }

  /// 获取所有境界配置
  Future<List<RealmConfig>> getAllRealms() async {
    final response = await _apiClient.get('/realm/all');
    final data = response.data['data'] as List;
    return data.map((e) => RealmConfig.fromJson(e)).toList();
  }

  /// 获取用户境界信息
  Future<UserRealm> getUserRealm() async {
    final response = await _apiClient.get('/realm/me');
    return UserRealm.fromJson(response.data['data']);
  }
}

/// 突破状态
class BreakthroughStatus {
  final bool canBreakthrough;
  final String? reason;
  final RealmModel currentRealm;
  final RealmModel targetRealm;
  final BreakthroughTask? task;

  BreakthroughStatus({
    required this.canBreakthrough,
    this.reason,
    required this.currentRealm,
    required this.targetRealm,
    this.task,
  });

  /// 创建一个空状态（用于错误兜底）
  factory BreakthroughStatus.empty() => BreakthroughStatus(
        canBreakthrough: false,
        reason: '数据加载失败',
        currentRealm: const RealmModel(id: 0, name: '凡人', level: 0, multiplier: 1.0),
        targetRealm: const RealmModel(id: 0, name: '凡人', level: 0, multiplier: 1.0),
      );

  factory BreakthroughStatus.fromJson(Map<String, dynamic> json) {
    return BreakthroughStatus(
      canBreakthrough: json['can_breakthrough'] as bool,
      reason: json['reason'] as String?,
      currentRealm: _parseRealmModel(json['current_realm']),
      targetRealm: _parseRealmModel(json['target_realm']),
      task: json['task'] != null 
          ? BreakthroughTask.fromJson(json['task']) 
          : null,
    );
  }
}



/// 突破任务
class BreakthroughTask {
  final String id;
  final String status;
  final BreakthroughProgress progress;
  final DateTime expiresAt;

  BreakthroughTask({
    required this.id,
    required this.status,
    required this.progress,
    required this.expiresAt,
  });

  factory BreakthroughTask.fromJson(Map<String, dynamic> json) {
    return BreakthroughTask(
      id: json['id'] as String,
      status: json['status'] as String,
      progress: BreakthroughProgress.fromJson(json['progress']),
      expiresAt: DateTime.parse(json['expires_at'] as String),
    );
  }
}

/// 突破进度
class BreakthroughProgress {
  final ProgressItem steps;
  final ProgressItem running;
  final ProgressItem cycling;
  final ProgressItem exercise;
  final double overall;

  BreakthroughProgress({
    required this.steps,
    required this.running,
    required this.cycling,
    required this.exercise,
    required this.overall,
  });

  factory BreakthroughProgress.fromJson(Map<String, dynamic> json) {
    return BreakthroughProgress(
      steps: ProgressItem.fromJson(json['steps']),
      running: ProgressItem.fromJson(json['running']),
      cycling: ProgressItem.fromJson(json['cycling']),
      exercise: ProgressItem.fromJson(json['exercise']),
      overall: (json['overall'] as num).toDouble(),
    );
  }
}

/// 单项进度
class ProgressItem {
  final int current;
  final int required;
  final double percent;

  ProgressItem({
    required this.current,
    required this.required,
    required this.percent,
  });

  factory ProgressItem.fromJson(Map<String, dynamic> json) {
    return ProgressItem(
      current: json['current'] as int,
      required: json['required'] as int,
      percent: (json['percent'] as num).toDouble(),
    );
  }
}

/// 开始突破结果
class StartBreakthroughResult {
  final bool success;
  final String message;
  final BreakthroughTask? task;

  StartBreakthroughResult({
    required this.success,
    required this.message,
    this.task,
  });

  factory StartBreakthroughResult.fromJson(Map<String, dynamic> json) {
    return StartBreakthroughResult(
      success: json['code'] == 0,
      message: json['message'] as String,
      task: json['data'] != null ? BreakthroughTask.fromJson(json['data']) : null,
    );
  }
}

/// 完成突破结果
class CompleteBreakthroughResult {
  final bool success;
  final String message;
  final RealmModel? newRealm;

  CompleteBreakthroughResult({
    required this.success,
    required this.message,
    this.newRealm,
  });

  factory CompleteBreakthroughResult.fromJson(Map<String, dynamic> json) {
    return CompleteBreakthroughResult(
      success: json['code'] == 0,
      message: json['message'] as String,
      newRealm: json['data'] != null ? _parseRealmModel(json['data']) : null,
    );
  }
}

/// 境界配置
class RealmConfig {
  final int level;
  final String name;
  final int qiRequired;
  final TaskRequirements task;

  RealmConfig({
    required this.level,
    required this.name,
    required this.qiRequired,
    required this.task,
  });

  factory RealmConfig.fromJson(Map<String, dynamic> json) {
    return RealmConfig(
      level: json['level'] as int,
      name: json['name'] as String,
      qiRequired: json['qi_required'] as int,
      task: TaskRequirements.fromJson(json['task']),
    );
  }
}

/// 任务要求
class TaskRequirements {
  final int steps;
  final int running;
  final int cycling;
  final int exercise;

  TaskRequirements({
    required this.steps,
    required this.running,
    required this.cycling,
    required this.exercise,
  });

  factory TaskRequirements.fromJson(Map<String, dynamic> json) {
    return TaskRequirements(
      steps: json['steps'] as int? ?? 0,
      running: json['running'] as int? ?? 0,
      cycling: json['cycling'] as int? ?? 0,
      exercise: json['exercise'] as int? ?? 0,
    );
  }
}

/// 用户境界（来自 /realm/me）
class UserRealm {
  final int realmLevel;
  final String realmName;
  final int currentQi;
  final int totalQi;
  final int breakthroughCount;
  final double multiplier;

  UserRealm({
    required this.realmLevel,
    required this.realmName,
    required this.currentQi,
    required this.totalQi,
    required this.breakthroughCount,
    required this.multiplier,
  });

  /// 创建一个空状态（用于错误兜底）
  factory UserRealm.empty() => UserRealm(
        realmLevel: 0,
        realmName: '凡人',
        currentQi: 0,
        totalQi: 0,
        breakthroughCount: 0,
        multiplier: 1.0,
      );

  factory UserRealm.fromJson(Map<String, dynamic> json) {
    return UserRealm(
      realmLevel: json['realm_level'] as int,
      realmName: json['realm_name'] as String,
      currentQi: json['current_qi'] as int? ?? 0,
      totalQi: json['total_qi'] as int? ?? 0,
      breakthroughCount: json['breakthrough_count'] as int? ?? 0,
      multiplier: (json['multiplier'] as num?)?.toDouble() ?? 1.0,
    );
  }
}

/// Parse realm data from various API response formats.
RealmModel _parseRealmModel(Map<String, dynamic> json) {
  return RealmModel(
    id: (json['id'] as num?)?.toInt() ?? 0,
    name: json['name'] as String? ?? '',
    level: (json['level'] as num?)?.toInt() ?? 0,
    multiplier: (json['multiplier'] as num?)?.toDouble() ?? 1.0,
    requiredTrueQi: (json['required_true_qi'] as num?)?.toInt() ?? (json['qi_required'] as num?)?.toInt(),
    description: json['description'] as String?,
  );
}
