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
    final raw = response.data['data'];
    if (raw is! Map) return const [];
    final list = raw['sects'] ?? raw['list'] ?? raw['items'];
    return _parseSectList(list);
  }

  /// 搜索宗门
  Future<List<Sect>> searchSects(String keyword) async {
    final response = await _apiClient.get(
      '/sect/search',
      queryParameters: {'keyword': keyword},
    );
    return _parseSectList(response.data['data']);
  }

  static List<Sect> _parseSectList(dynamic data) {
    if (data is! List) return const [];
    return data
        .whereType<Map>()
        .map((e) => Sect.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  /// 获取我的宗门
  Future<Sect?> getMySect() async {
    final response = await _apiClient.get('/sect/my');
    final data = response.data['data'];
    if (data == null) return null;
    if (data is! Map) return null;
    // 兼容两种结构：{ sect: {...} } 或直接是 sect 对象
    final sectData = data['sect'] is Map ? data['sect'] : data;
    if (sectData is! Map) return null;
    return Sect.fromJson(Map<String, dynamic>.from(sectData));
  }

  /// 获取宗门排行榜
  Future<List<SectLeaderboard>> getLeaderboard({int limit = 50}) async {
    final response = await _apiClient.get(
      '/sect/leaderboard',
      queryParameters: {'limit': limit},
    );
    return _parseList<SectLeaderboard>(
      response.data['data'],
      SectLeaderboard.fromJson,
    );
  }

  /// 获取宗门等级配置
  Future<List<SectLevelConfig>> getLevelConfig() async {
    final response = await _apiClient.get('/sect/config');
    return _parseList<SectLevelConfig>(
      response.data['data'],
      SectLevelConfig.fromJson,
    );
  }

  /// 获取宗门详情
  Future<SectDetail> getSect(String sectId) async {
    final response = await _apiClient.get('/sect/$sectId');
    final data = response.data['data'];
    if (data is! Map) {
      throw const FormatException('获取宗门详情失败：返回数据格式错误');
    }
    return SectDetail.fromJson(Map<String, dynamic>.from(data));
  }

  /// 获取宗门成员列表
  Future<List<SectMember>> getSectMembers(String sectId) async {
    final response = await _apiClient.get('/sect/$sectId/members');
    return _parseList<SectMember>(response.data['data'], SectMember.fromJson);
  }

  static List<T> _parseList<T>(
    dynamic data,
    T Function(Map<String, dynamic>) factory,
  ) {
    if (data is! List) return const [];
    return data
        .whereType<Map>()
        .map((e) => factory(Map<String, dynamic>.from(e)))
        .toList();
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

  // ==================== 加入申请（Plan 2 T4.3） ====================

  /// 提交加入申请（附言可选，最长 500 字）
  Future<SectJoinRequest> submitJoinRequest(String sectId, {String? applicantNote}) async {
    final response = await _apiClient.post(
      '/sect/$sectId/join-request',
      data: {
        if (applicantNote != null && applicantNote.isNotEmpty) 'applicant_note': applicantNote,
      },
    );
    return SectJoinRequest.fromJson(Map<String, dynamic>.from(response.data['data']));
  }

  /// 长老/宗主查看宗门待审批列表
  Future<List<SectJoinRequest>> listPendingJoinRequests(String sectId) async {
    final response = await _apiClient.get('/sect/$sectId/join-requests');
    return _parseList<SectJoinRequest>(
      response.data['data'],
      SectJoinRequest.fromJson,
    );
  }

  /// 用户自己查看自己的申请历史
  Future<List<SectJoinRequest>> listMyJoinRequests() async {
    final response = await _apiClient.get('/sect/join-requests/mine');
    return _parseList<SectJoinRequest>(
      response.data['data'],
      SectJoinRequest.fromJson,
    );
  }

  /// 撤销自己的 pending 申请
  Future<SectJoinRequest> cancelJoinRequest(String requestId) async {
    final response = await _apiClient.post('/sect/join-requests/$requestId/cancel');
    return SectJoinRequest.fromJson(Map<String, dynamic>.from(response.data['data']));
  }

  /// 长老/宗主审批
  /// [decision] 必须为 'approved' 或 'rejected'
  /// [reviewNote] 可选驳回/批准备注
  Future<({SectJoinRequest request, bool joined})> reviewJoinRequest(
    String requestId, {
    required String decision,
    String? reviewNote,
  }) async {
    final response = await _apiClient.post(
      '/sect/join-requests/$requestId/review',
      data: {
        'decision': decision,
        if (reviewNote != null && reviewNote.isNotEmpty) 'review_note': reviewNote,
      },
    );
    final data = Map<String, dynamic>.from(response.data['data']);
    final request = SectJoinRequest.fromJson(Map<String, dynamic>.from(data['request']));
    final joined = (data['joined'] as bool?) ?? (decision == 'approved');
    return (request: request, joined: joined);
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

/// 宗门加入申请
class SectJoinRequest {
  final String id;
  final String sectId;
  final String userId;
  final String? applicantNote;
  final String status; // pending | approved | rejected | cancelled
  final DateTime createdAt;
  final DateTime? reviewedAt;
  final String? reviewedBy;
  final String? reviewNote;

  // 长老视图下的用户信息（listPending 接口附带的字段，可选）
  final String? nickname;
  final String? avatar;
  final int? realmLevel;

  const SectJoinRequest({
    required this.id,
    required this.sectId,
    required this.userId,
    required this.status,
    required this.createdAt,
    this.applicantNote,
    this.reviewedAt,
    this.reviewedBy,
    this.reviewNote,
    this.nickname,
    this.avatar,
    this.realmLevel,
  });

  bool get isPending => status == 'pending';
  bool get isApproved => status == 'approved';
  bool get isRejected => status == 'rejected';
  bool get isCancelled => status == 'cancelled';

  factory SectJoinRequest.fromJson(Map<String, dynamic> json) {
    DateTime? parseDt(dynamic v) =>
        v == null || (v is String && v.isEmpty) ? null : DateTime.tryParse(v);
    return SectJoinRequest(
      id: json['id'] as String,
      sectId: json['sect_id'] as String,
      userId: json['user_id'] as String,
      applicantNote: json['applicant_note'] as String?,
      status: json['status'] as String? ?? 'pending',
      createdAt: parseDt(json['created_at']) ?? DateTime.now(),
      reviewedAt: parseDt(json['reviewed_at']),
      reviewedBy: json['reviewed_by'] as String?,
      reviewNote: json['review_note'] as String?,
      nickname: json['nickname'] as String?,
      avatar: json['avatar'] as String?,
      realmLevel: (json['realm_level'] as num?)?.toInt(),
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
