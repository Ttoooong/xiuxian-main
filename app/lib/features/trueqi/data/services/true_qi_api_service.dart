import '../../../../core/network/api_client.dart';
import '../../../auth/data/models/user_model.dart';

/// 真气 API 服务
class TrueQiApiService {
  final ApiClient _apiClient;

  TrueQiApiService(this._apiClient);

  /// 获取当前真气概览（调用 /true-qi/overview 端点）
  Future<TrueQiResponse> getTrueQi() async {
    final response = await _apiClient.get('/true-qi/overview');
    final data = response.data['data'];
    if (data is! Map) {
      return TrueQiResponse(currentTrueQi: 0, dailyTrueQi: 0, multiplier: 1.0);
    }
    final currentTrueQi = _toInt(data['current_qi'] ?? data['current_true_qi']);
    int dailyTrueQi = 0;
    final today = data['today'];
    if (today is Map) {
      dailyTrueQi = _toInt(today['total'] ?? today['total_qi']);
    }
    if (dailyTrueQi == 0) {
      dailyTrueQi = _toInt(data['today_earned']);
    }
    return TrueQiResponse(
      currentTrueQi: currentTrueQi,
      dailyTrueQi: dailyTrueQi,
      multiplier: 1.0,
      realm: null,
    );
  }

  /// 获取真气流水
  Future<List<TrueQiLogItem>> getTrueQiLogs({int days = 7, int limit = 50}) async {
    final response = await _apiClient.get(
      '/true-qi/logs',
      queryParameters: {'days': days, 'limit': limit},
    );
    final data = response.data['data'];
    if (data is! Map) return const [];
    final logs = data['logs'] ?? data['records'] ?? data['items'];
    if (logs is! List) return const [];
    return logs
        .whereType<Map>()
        .map((e) => TrueQiLogItem.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  /// 获取真气概览统计
  Future<TrueQiOverview> getOverview() async {
    final response = await _apiClient.get('/true-qi/overview');
    final data = response.data['data'];
    if (data is! Map) {
      return TrueQiOverview(
        currentTrueQi: 0,
        totalEarned: 0,
        totalSpent: 0,
        todayEarned: 0,
        thisWeekEarned: 0,
        thisMonthEarned: 0,
      );
    }
    return TrueQiOverview.fromJson(Map<String, dynamic>.from(data));
  }

  static int _toInt(dynamic v) {
    if (v == null) return 0;
    if (v is int) return v;
    if (v is num) return v.toInt();
    if (v is String) return int.tryParse(v) ?? 0;
    return 0;
  }
}

/// 真气响应
class TrueQiResponse {
  final int currentTrueQi;
  final int dailyTrueQi;
  final double multiplier;
  final RealmModel? realm;

  TrueQiResponse({
    required this.currentTrueQi,
    required this.dailyTrueQi,
    required this.multiplier,
    this.realm,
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
    final createdAt = json['created_at'] is String
        ? DateTime.tryParse(json['created_at'] as String) ?? DateTime.now()
        : DateTime.now();
    return TrueQiLogItem(
      id: TrueQiApiService._toInt(json['id']),
      type: json['type']?.toString() ?? 'unknown',
      amount: TrueQiApiService._toInt(json['amount']),
      balance: TrueQiApiService._toInt(json['balance_after']),
      description: json['description']?.toString() ?? '',
      createdAt: createdAt,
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
      currentTrueQi: TrueQiApiService._toInt(json['current_true_qi']),
      totalEarned: TrueQiApiService._toInt(json['total_earned']),
      totalSpent: TrueQiApiService._toInt(json['total_spent']),
      todayEarned: TrueQiApiService._toInt(json['today_earned']),
      thisWeekEarned: TrueQiApiService._toInt(json['this_week_earned']),
      thisMonthEarned: TrueQiApiService._toInt(json['this_month_earned']),
    );
  }
}
