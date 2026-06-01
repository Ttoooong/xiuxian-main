import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';

/// 真气 API 服务
class TrueQiApiService {
  final ApiClient _apiClient;

  TrueQiApiService(this._apiClient);

  /// 获取当前真气和用户信息（复用 profile 接口）
  Future<TrueQiResponse> getTrueQi() async {
    final response = await _apiClient.get(ApiConstants.profile);
    final data = response.data['data'];
    return TrueQiResponse(
      currentTrueQi: data['true_qi'] as int,
      dailyTrueQi: data['daily_steps'] as int,
      multiplier: (data['realm']?['multiplier'] as num?)?.toDouble() ?? 1.0,
      realm: data['realm'] != null 
          ? RealmInfo(
              id: data['realm']['id'],
              name: data['realm']['name'],
              level: data['realm']['level'],
              multiplier: (data['realm']['multiplier'] as num).toDouble(),
            )
          : null,
    );
  }

  /// 获取真气流水
  Future<List<TrueQiLogItem>> getTrueQiLogs({int days = 7, int limit = 50}) async {
    final response = await _apiClient.get(
      '/true-qi/logs',
      queryParameters: {'days': days, 'limit': limit},
    );
    final data = response.data['data']['logs'] as List;
    return data.map((e) => TrueQiLogItem.fromJson(e)).toList();
  }

  /// 获取真气概览统计
  Future<TrueQiOverview> getOverview() async {
    final response = await _apiClient.get('/true-qi/overview');
    return TrueQiOverview.fromJson(response.data['data']);
  }
}

/// 真气响应
class TrueQiResponse {
  final int currentTrueQi;
  final int dailyTrueQi;
  final double multiplier;
  final RealmInfo? realm;

  TrueQiResponse({
    required this.currentTrueQi,
    required this.dailyTrueQi,
    required this.multiplier,
    this.realm,
  });
}

/// 境界信息
class RealmInfo {
  final int id;
  final String name;
  final int level;
  final double multiplier;

  RealmInfo({
    required this.id,
    required this.name,
    required this.level,
    required this.multiplier,
  });
}

/// 真气流水项
class TrueQiLogItem {
  final int id;
  final String type;
  final int amount;
  final int balance;
  final String description;
  final DateTime createdAt;

  TrueQiLogItem({
    required this.id,
    required this.type,
    required this.amount,
    required this.balance,
    required this.description,
    required this.createdAt,
  });

  factory TrueQiLogItem.fromJson(Map<String, dynamic> json) {
    return TrueQiLogItem(
      id: json['id'] as int,
      type: json['type'] as String,
      amount: json['amount'] as int,
      balance: json['balance_after'] as int,
      description: json['description'] as String,
      createdAt: DateTime.parse(json['created_at'] as String),
    );
  }
}

/// 真气概览
class TrueQiOverview {
  final int currentTrueQi;
  final int totalEarned;
  final int totalSpent;
  final int todayEarned;
  final int thisWeekEarned;
  final int thisMonthEarned;

  TrueQiOverview({
    required this.currentTrueQi,
    required this.totalEarned,
    required this.totalSpent,
    required this.todayEarned,
    required this.thisWeekEarned,
    required this.thisMonthEarned,
  });

  factory TrueQiOverview.fromJson(Map<String, dynamic> json) {
    return TrueQiOverview(
      currentTrueQi: json['current_true_qi'] as int,
      totalEarned: json['total_earned'] as int,
      totalSpent: json['total_spent'] as int,
      todayEarned: json['today_earned'] as int,
      thisWeekEarned: json['this_week_earned'] as int,
      thisMonthEarned: json['this_month_earned'] as int,
    );
  }
}
