import '../../../../core/network/api_client.dart';

/// 排行榜 API 服务
class RankApiService {
  final ApiClient _apiClient;

  RankApiService(this._apiClient);

  /// 获取真气排行榜
  Future<List<RankItem>> getTrueQiRank({int limit = 50}) async {
    final response = await _apiClient.get(
      '/leaderboard/ranks/true-qi',
      queryParameters: {'limit': limit},
    );
    return _parseEntries(response.data['data']);
  }

  /// 获取步数排行榜
  Future<List<RankItem>> getStepsRank({
    String period = 'day',
    int limit = 50,
  }) async {
    final response = await _apiClient.get(
      '/leaderboard/ranks/steps',
      queryParameters: {'period': period, 'limit': limit},
    );
    return _parseEntries(response.data['data']);
  }

  /// 获取境界排行榜
  Future<List<RankItem>> getRealmRank({int limit = 50}) async {
    final response = await _apiClient.get(
      '/leaderboard/ranks/realm',
      queryParameters: {'limit': limit},
    );
    return _parseEntries(response.data['data']);
  }

  /// 获取我的排名
  Future<MyRankResponse> getMyRank() async {
    final response = await _apiClient.get('/leaderboard/ranks/my-rank');
    return MyRankResponse.fromJson(response.data['data']);
  }

  static List<RankItem> _parseEntries(dynamic data) {
    if (data is! Map) return const [];
    // 兼容多种后端字段名：entries / list / items
    final raw = data['entries'] ?? data['list'] ?? data['items'];
    if (raw is! List) return const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(RankItem.fromJson)
        .toList();
  }
}

/// 排行榜项
class RankItem {
  final int rank;
  final String userId;
  final String nickname;
  final String? avatar;
  final int value; // 真气或步数或境界等级
  final String? realm;
  final int? realmLevel;

  RankItem({
    required this.rank,
    required this.userId,
    required this.nickname,
    this.avatar,
    required this.value,
    this.realm,
    this.realmLevel,
  });

  factory RankItem.fromJson(Map<String, dynamic> json) {
    return RankItem(
      rank: _toInt(json['rank']),
      userId: json['user_id']?.toString() ?? '',
      nickname: json['nickname']?.toString() ?? '道友',
      avatar: json['avatar']?.toString(),
      value: _toInt(json['score'] ?? json['value']),
      realm: json['realm_name']?.toString(),
      realmLevel: _tryInt(json['realm_level']),
    );
  }

  static int _toInt(dynamic v) {
    if (v == null) return 0;
    if (v is int) return v;
    if (v is num) return v.toInt();
    if (v is String) return int.tryParse(v) ?? 0;
    return 0;
  }

  static int? _tryInt(dynamic v) {
    if (v == null) return null;
    if (v is int) return v;
    if (v is num) return v.toInt();
    if (v is String) return int.tryParse(v);
    return null;
  }
}

/// 我的排名
class MyRankResponse {
  final int trueQiRank;
  final int stepsRank;
  final int realmRank;
  final int totalUsers;

  MyRankResponse({
    required this.trueQiRank,
    required this.stepsRank,
    required this.realmRank,
    required this.totalUsers,
  });

  factory MyRankResponse.fromJson(Map<String, dynamic> json) {
    return MyRankResponse(
      trueQiRank: RankItem._toInt(json['true_qi_rank']),
      stepsRank: RankItem._toInt(json['steps_rank']),
      realmRank: RankItem._toInt(json['realm_rank']),
      totalUsers: RankItem._toInt(json['total_users']),
    );
  }
}
