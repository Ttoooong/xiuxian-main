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
    final data = response.data['data']['entries'] as List;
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
    final data = response.data['data']['entries'] as List;
    return data.map((e) => RankItem.fromJson(e)).toList();
  }

  /// 获取境界排行榜
  Future<List<RankItem>> getRealmRank({int limit = 50}) async {
    final response = await _apiClient.get(
      '/leaderboard/ranks/realm',
      queryParameters: {'limit': limit},
    );
    final data = response.data['data']['entries'] as List;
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
      rank: json['rank'] as int,
      userId: json['user_id'] as String,
      nickname: json['nickname'] as String,
      avatar: json['avatar'] as String?,
      value: (json['score'] as num?)?.toInt() ?? 0,
      realm: json['realm_name'] as String?,
      realmLevel: json['realm_level'] as int?,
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
      trueQiRank: json['true_qi_rank'] as int,
      stepsRank: json['steps_rank'] as int,
      realmRank: json['realm_rank'] as int,
      totalUsers: json['total_users'] as int,
    );
  }
}
