import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';

/// 健康数据 API 服务
class HealthApiService {
  final ApiClient _apiClient;

  HealthApiService(this._apiClient);

  /// 同步健康数据
  ///
  /// **隐私/PII 脱敏策略**：
  /// 1. 上报 body **不携带 user_id / device_id / token** — 后端从 `Authorization` 头的 JWT
  ///    取 `userId`（`req.userId!`），前端无须也无法在 payload 中传，避免日志/抓包/代理
  ///    中间环节泄露用户标识。
  /// 2. 客户端 SDK（health_connect / health_kit）写入步数等记录时，
  ///    **不应同时写入 user identifier**；如插件默认写入，须在调用前清空
  ///    `metadata.user_id` / `HKMetadataKeyExternalUUID`。
  /// 3. 后续若需做跨设备匿名聚合，使用服务端 `health_records.anonymous_uid`
  ///    （HMAC-SHA256(userId, serverPepper)），绝不复用明文 userId。
  Future<HealthSyncResponse> syncHealthData({
    required int steps,
    int? calories,
    double? runningDistance,
    double? cyclingDistance,
    int? exerciseDuration,
    double? sleepHours,
    String? date,
  }) async {
    final response = await _apiClient.post(
      ApiConstants.healthSync,
      data: {
        'steps': steps,
        if (calories != null) 'calories': calories,
        if (runningDistance != null) 'running_distance': runningDistance,
        if (cyclingDistance != null) 'cycling_distance': cyclingDistance,
        if (exerciseDuration != null) 'exercise_duration': exerciseDuration,
        if (sleepHours != null) 'sleep_hours': sleepHours,
        if (date != null) 'date': date,
      },
    );
    return HealthSyncResponse.fromJson(response.data['data']);
  }

  /// 获取健康数据统计
  Future<HealthStatsResponse> getStats({String period = 'week'}) async {
    final response = await _apiClient.get(
      ApiConstants.healthStats,
      queryParameters: {'period': period},
    );
    return HealthStatsResponse.fromJson(response.data['data']);
  }

  /// 获取健康数据历史
  Future<HealthHistoryResponse> getHistory({int page = 1, int pageSize = 30}) async {
    final response = await _apiClient.get(
      ApiConstants.healthHistory,
      queryParameters: {'page': page, 'page_size': pageSize},
    );
    return HealthHistoryResponse.fromJson(response.data['data']);
  }
}

/// 健康数据同步响应
class HealthSyncResponse {
  final int trueQiEarned;
  final int dailyTrueQi;
  final double multiplier;
  final HealthRecord healthRecord;

  HealthSyncResponse({
    required this.trueQiEarned,
    required this.dailyTrueQi,
    required this.multiplier,
    required this.healthRecord,
  });

  factory HealthSyncResponse.fromJson(Map<String, dynamic> json) {
    return HealthSyncResponse(
      trueQiEarned: (json['true_qi_earned'] as num?)?.toInt() ?? 0,
      dailyTrueQi: (json['daily_true_qi'] as num?)?.toInt() ?? 0,
      multiplier: (json['multiplier'] as num?)?.toDouble() ?? 1.0,
      healthRecord: HealthRecord.fromJson(json['health_record'] as Map<String, dynamic>? ?? {}),
    );
  }
}

/// 健康记录
class HealthRecord {
  final int steps;
  final int calories;
  final int runningDistance;
  final int cyclingDistance;
  final int exerciseDuration;

  HealthRecord({
    required this.steps,
    required this.calories,
    required this.runningDistance,
    required this.cyclingDistance,
    required this.exerciseDuration,
  });

  factory HealthRecord.fromJson(Map<String, dynamic> json) {
    return HealthRecord(
      steps: (json['steps'] as num?)?.toInt() ?? 0,
      calories: (json['calories'] as num?)?.toInt() ?? 0,
      runningDistance: (json['running_distance'] as num?)?.toInt() ?? 0,
      cyclingDistance: (json['cycling_distance'] as num?)?.toInt() ?? 0,
      exerciseDuration: (json['exercise_duration'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 健康数据统计响应
class HealthStatsResponse {
  final String period;
  final int totalSteps;
  final int totalCalories;
  final int totalDistance;
  final int totalActiveMinutes;
  final int totalTrueQi;
  final double dailyAvg;
  final List<ChartDataPoint> chartData;

  HealthStatsResponse({
    required this.period,
    required this.totalSteps,
    required this.totalCalories,
    required this.totalDistance,
    required this.totalActiveMinutes,
    required this.totalTrueQi,
    required this.dailyAvg,
    required this.chartData,
  });

  factory HealthStatsResponse.fromJson(Map<String, dynamic> json) {
    return HealthStatsResponse(
      period: json['period'] as String? ?? 'week',
      totalSteps: (json['total_steps'] as num?)?.toInt() ?? 0,
      totalCalories: (json['total_calories'] as num?)?.toInt() ?? 0,
      totalDistance: (json['total_distance'] as num?)?.toInt() ?? 0,
      totalActiveMinutes: (json['total_active_minutes'] as num?)?.toInt() ?? 0,
      totalTrueQi: (json['total_true_qi'] as num?)?.toInt() ?? 0,
      dailyAvg: (json['daily_avg'] as num?)?.toDouble() ?? 0.0,
      chartData: (json['chart_data'] as List?)
          ?.map((e) => ChartDataPoint.fromJson(e as Map<String, dynamic>))
          .toList() ?? [],
    );
  }
}

/// 图表数据点
class ChartDataPoint {
  final String date;
  final int steps;
  final int trueQi;

  ChartDataPoint({required this.date, required this.steps, required this.trueQi});

  factory ChartDataPoint.fromJson(Map<String, dynamic> json) {
    return ChartDataPoint(
      date: json['date'] as String? ?? '',
      steps: (json['steps'] as num?)?.toInt() ?? 0,
      trueQi: (json['true_qi'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 健康数据历史响应
class HealthHistoryResponse {
  final int total;
  final int page;
  final int pageSize;
  final List<HealthRecordItem> records;

  HealthHistoryResponse({
    required this.total,
    required this.page,
    required this.pageSize,
    required this.records,
  });

  factory HealthHistoryResponse.fromJson(Map<String, dynamic> json) {
    return HealthHistoryResponse(
      total: (json['total'] as num?)?.toInt() ?? 0,
      page: (json['page'] as num?)?.toInt() ?? 1,
      pageSize: (json['page_size'] as num?)?.toInt() ?? 30,
      records: (json['records'] as List?)
          ?.map((e) => HealthRecordItem.fromJson(e as Map<String, dynamic>))
          .toList() ?? [],
    );
  }
}

/// 健康记录项
class HealthRecordItem {
  final String date;
  final int steps;
  final int calories;
  final int runningDistance;
  final int cyclingDistance;
  final int exerciseDuration;
  final int trueQiEarned;

  HealthRecordItem({
    required this.date,
    required this.steps,
    required this.calories,
    required this.runningDistance,
    required this.cyclingDistance,
    required this.exerciseDuration,
    required this.trueQiEarned,
  });

  factory HealthRecordItem.fromJson(Map<String, dynamic> json) {
    return HealthRecordItem(
      date: json['date'] as String? ?? '',
      steps: (json['steps'] as num?)?.toInt() ?? 0,
      calories: (json['calories'] as num?)?.toInt() ?? 0,
      runningDistance: (json['running_distance'] as num?)?.toInt() ?? 0,
      cyclingDistance: (json['cycling_distance'] as num?)?.toInt() ?? 0,
      exerciseDuration: (json['exercise_duration'] as num?)?.toInt() ?? 0,
      trueQiEarned: (json['true_qi_earned'] as num?)?.toInt() ?? 0,
    );
  }
}
