import '../../../../core/constants/api_constants.dart';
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
    final data = response.data['data']['rank'] as List;
    return data.map((e) => RankItem.fromJson(e)).toList();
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
    final data = response.data['data']['rank'] as List;
    return data.map((e) => RankItem.fromJson(e)).toList();
  }

  /// 获取境界排行榜
  Future<List<RankItem>> getRealmRank({int limit = 50}) async {
    final response = await _apiClient.get(
      '/leaderboard/ranks/realm',
      queryParameters: {'limit': limit},
    );
    final data = response.data['data']['rank'] as List;
    return data.map((e) => RankItem.fromJson(e)).toList();
  }

  /// 获取我的排名
  Future<MyRankResponse> getMyRank() async {
    final response = await _apiClient.get('/leaderboard/ranks/my-rank');
    return MyRankResponse.fromJson(response.data['data']);
  }
}

/// 排行榜项
class RankItem {
  final int rank;
  final int userId;
  final String nickname;
  final String? avatar;
  final int value; // 真气或步数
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
      rank: json['rank'] as int,
      userId: json['userId'] as int,
      nickname: json['nickname'] as String,
      avatar: json['avatar'] as String?,
      value: json['trueQi'] ?? json['steps'] ?? 0,
      realm: json['realm'] as String?,
      realmLevel: json['realmLevel'] as int?,
    );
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
      trueQiRank: json['trueQiRank'] as int,
      stepsRank: json['stepsRank'] as int,
      realmRank: json['realmRank'] as int,
      totalUsers: json['totalUsers'] as int,
    );
  }
}
