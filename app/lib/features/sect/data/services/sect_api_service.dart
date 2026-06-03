import 'package:dio/dio.dart';
import '../../../../core/network/api_client.dart';

/// 宗门 API 服务
class SectApiService {
  final ApiClient _apiClient;

  SectApiService(this._apiClient);

  /// 创建宗门
  Future<Sect> createSect({
    required String name,
    required String description,
    String? icon,
  }) async {
    final response = await _apiClient.post('/sect', data: {
      'name': name,
      'description': description,
      'icon': icon,
    });
    return Sect.fromJson(response.data['data']);
  }

  /// 获取宗门列表
  Future<List<Sect>> getSectList({int page = 1, int pageSize = 20}) async {
    final response = await _apiClient.get(
      '/sect',
      queryParameters: {'page': page, 'page_size': pageSize},
    );
    final data = response.data['data']['sects'] as List;
    return data.map((e) => Sect.fromJson(e)).toList();
  }

  /// 搜索宗门
  Future<List<Sect>> searchSects(String keyword) async {
    final response = await _apiClient.get(
      '/sect/search',
      queryParameters: {'keyword': keyword},
    );
    final data = response.data['data'] as List;
    return data.map((e) => Sect.fromJson(e)).toList();
  }

  /// 获取我的宗门
  Future<Sect?> getMySect() async {
    final response = await _apiClient.get('/sect/my');
    if (response.data['data'] == null) return null;
    return Sect.fromJson(response.data['data']['sect']);
  }

  /// 获取宗门排行榜
  Future<List<SectLeaderboard>> getLeaderboard({int limit = 50}) async {
    final response = await _apiClient.get(
      '/sect/leaderboard',
      queryParameters: {'limit': limit},
    );
    final data = response.data['data'] as List;
    return data.map((e) => SectLeaderboard.fromJson(e)).toList();
  }

  /// 获取宗门等级配置
  Future<List<SectLevelConfig>> getLevelConfig() async {
    final response = await _apiClient.get('/sect/config');
    final data = response.data['data'] as List;
    return data.map((e) => SectLevelConfig.fromJson(e)).toList();
  }

  /// 获取宗门详情
  Future<SectDetail> getSect(String sectId) async {
    final response = await _apiClient.get('/sect/$sectId');
    return SectDetail.fromJson(response.data['data']);
  }

  /// 获取宗门成员列表
  Future<List<SectMember>> getSectMembers(String sectId) async {
    final response = await _apiClient.get('/sect/$sectId/members');
    final data = response.data['data'] as List;
    return data.map((e) => SectMember.fromJson(e)).toList();
  }

  /// 加入宗门
  Future<void> joinSect(String sectId) async {
    await _apiClient.post('/sect/$sectId/join');
  }

  /// 离开宗门
  Future<void> leaveSect(String sectId) async {
    await _apiClient.post('/sect/$sectId/leave');
  }

  /// 设置长老
  Future<void> setElder(String sectId, String targetUserId) async {
    await _apiClient.post('/sect/$sectId/elder/$targetUserId');
  }

  /// 移除长老
  Future<void> removeElder(String sectId, String targetUserId) async {
    await _apiClient.delete('/sect/$sectId/elder/$targetUserId');
  }

  /// 转让宗主
  Future<void> transferLeadership(String sectId, String targetUserId) async {
    await _apiClient.post('/sect/$sectId/transfer/$targetUserId');
  }

  /// 解散宗门
  Future<void> dismissSect(String sectId) async {
    await _apiClient.delete('/sect/$sectId');
  }
}

/// 宗门
class Sect {
  final String id;
  final String name;
  final String description;
  final String? icon;
  final int level;
  final int memberCount;
  final int totalTrueQi;
  final String leaderId;
  final String leaderName;
  final DateTime createdAt;

  Sect({
    required this.id,
    required this.name,
    required this.description,
    this.icon,
    required this.level,
    required this.memberCount,
    required this.totalTrueQi,
    required this.leaderId,
    required this.leaderName,
    required this.createdAt,
  });

  factory Sect.fromJson(Map<String, dynamic> json) {
    return Sect(
      id: json['id'] as String,
      name: json['name'] as String,
      description: json['description'] as String? ?? '',
      icon: json['icon'] as String?,
      level: json['level'] as int? ?? 1,
      memberCount: json['member_count'] as int? ?? 0,
      totalTrueQi: json['total_true_qi'] as int? ?? 0,
      leaderId: json['leader_id'] as String? ?? '',
      leaderName: json['leader_name'] as String? ?? '未知',
      createdAt: json['created_at'] != null ? DateTime.parse(json['created_at'] as String) : DateTime.now(),
    );
  }
}

/// 宗门详情
class SectDetail extends Sect {
  final List<SectMember> members;
  final int rank;

  SectDetail({
    required super.id,
    required super.name,
    required super.description,
    super.icon,
    required super.level,
    required super.memberCount,
    required super.totalTrueQi,
    required super.leaderId,
    required super.leaderName,
    required super.createdAt,
    required this.members,
    required this.rank,
  });

  factory SectDetail.fromJson(Map<String, dynamic> json) {
    return SectDetail(
      id: json['id'] as String,
      name: json['name'] as String,
      description: json['description'] as String? ?? '',
      icon: json['icon'] as String?,
      level: json['level'] as int? ?? 1,
      memberCount: json['member_count'] as int? ?? 0,
      totalTrueQi: json['total_true_qi'] as int? ?? 0,
      leaderId: json['leader_id'] as String? ?? '',
      leaderName: json['leader_name'] as String? ?? '未知',
      createdAt: json['created_at'] != null ? DateTime.parse(json['created_at'] as String) : DateTime.now(),
      members: (json['members'] as List?)
              ?.map((e) => SectMember.fromJson(e))
              .toList() ??
          [],
      rank: json['rank'] as int? ?? 0,
    );
  }
}

/// 宗门成员
class SectMember {
  final String id;
  final String userId;
  final String nickname;
  final String? avatar;
  final String role; // leader, elder, member
  final int contribution; // 贡献值
  final DateTime joinedAt;

  SectMember({
    required this.id,
    required this.userId,
    required this.nickname,
    this.avatar,
    required this.role,
    required this.contribution,
    required this.joinedAt,
  });

  factory SectMember.fromJson(Map<String, dynamic> json) {
    return SectMember(
      id: json['id'] as String,
      userId: json['user_id'] as String,
      nickname: json['nickname'] as String,
      avatar: json['avatar'] as String?,
      role: json['role'] as String? ?? 'member',
      contribution: json['contribution'] as int? ?? 0,
      joinedAt: DateTime.parse(json['joined_at'] as String),
    );
  }
}

/// 宗门排行榜项
class SectLeaderboard {
  final int rank;
  final String sectId;
  final String sectName;
  final int level;
  final int totalTrueQi;
  final int memberCount;

  SectLeaderboard({
    required this.rank,
    required this.sectId,
    required this.sectName,
    required this.level,
    required this.totalTrueQi,
    required this.memberCount,
  });

  factory SectLeaderboard.fromJson(Map<String, dynamic> json) {
    return SectLeaderboard(
      rank: json['rank'] as int,
      sectId: json['sect_id'] as String,
      sectName: json['sect_name'] as String,
      level: json['level'] as int? ?? 1,
      totalTrueQi: json['total_true_qi'] as int,
      memberCount: json['member_count'] as int,
    );
  }
}

/// 宗门等级配置
class SectLevelConfig {
  final int level;
  final String name;
  final int maxMembers;
  final int requiredTrueQi;

  SectLevelConfig({
    required this.level,
    required this.name,
    required this.maxMembers,
    required this.requiredTrueQi,
  });

  factory SectLevelConfig.fromJson(Map<String, dynamic> json) {
    return SectLevelConfig(
      level: json['level'] as int,
      name: json['name'] as String,
      maxMembers: json['max_members'] as int,
      requiredTrueQi: json['required_true_qi'] as int,
    );
  }
}
