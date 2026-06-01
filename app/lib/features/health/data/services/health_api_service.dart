import 'package:dio/dio.dart';
import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';

/// 健康数据 API 服务
class HealthApiService {
  final ApiClient _apiClient;

  HealthApiService(this._apiClient);

  /// 同步健康数据
  Future<HealthSyncResponse> syncHealthData({
    required int steps,
    int? calories,
    int? runningDistance,
    int? cyclingDistance,
    int? exerciseDuration,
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
      trueQiEarned: json['true_qi_earned'] as int,
      dailyTrueQi: json['daily_true_qi'] as int,
      multiplier: (json['multiplier'] as num).toDouble(),
      healthRecord: HealthRecord.fromJson(json['health_record']),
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
      steps: json['steps'] as int,
      calories: json['calories'] as int,
      runningDistance: json['running_distance'] as int,
      cyclingDistance: json['cycling_distance'] as int,
      exerciseDuration: json['exercise_duration'] as int,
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
      period: json['period'] as String,
      totalSteps: json['total_steps'] as int,
      totalCalories: json['total_calories'] as int,
      totalDistance: json['total_distance'] as int,
      totalActiveMinutes: json['total_active_minutes'] as int,
      totalTrueQi: json['total_true_qi'] as int,
      dailyAvg: (json['daily_avg'] as num).toDouble(),
      chartData: (json['chart_data'] as List)
          .map((e) => ChartDataPoint.fromJson(e))
          .toList(),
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
      date: json['date'] as String,
      steps: json['steps'] as int,
      trueQi: json['true_qi'] as int,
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
      total: json['total'] as int,
      page: json['page'] as int,
      pageSize: json['page_size'] as int,
      records: (json['records'] as List)
          .map((e) => HealthRecordItem.fromJson(e))
          .toList(),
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
      date: json['date'] as String,
      steps: json['steps'] as int,
      calories: json['calories'] as int,
      runningDistance: json['running_distance'] as int,
      cyclingDistance: json['cycling_distance'] as int,
      exerciseDuration: json['exercise_duration'] as int,
      trueQiEarned: json['true_qi_earned'] as int,
    );
  }
}
