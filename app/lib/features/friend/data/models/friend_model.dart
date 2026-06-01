/// 好友模型
class Friend {
  final String id;
  final String friendId;
  final String nickname;
  final String? username;
  final String realmName;
  final int totalQi;

  Friend({
    required this.id,
    required this.friendId,
    required this.nickname,
    this.username,
    this.realmName = '凡人',
    this.totalQi = 0,
  });

  factory Friend.fromJson(Map<String, dynamic> json) {
    return Friend(
      id: json['id'] as String? ?? '',
      friendId: json['friend_id'] as String? ?? json['id'] as String? ?? '',
      nickname: json['nickname'] as String? ?? '修友',
      username: json['username'] as String?,
      realmName: json['realm_name'] as String? ?? '凡人',
      totalQi: json['total_qi'] as int? ?? 0,
    );
  }
}

/// 好友请求模型
class FriendRequest {
  final String id;
  final String userId;
  final String nickname;
  final String? username;
  final DateTime? createdAt;

  FriendRequest({
    required this.id,
    required this.userId,
    required this.nickname,
    this.username,
    this.createdAt,
  });

  factory FriendRequest.fromJson(Map<String, dynamic> json) {
    return FriendRequest(
      id: json['id'] as String? ?? '',
      userId: json['user_id'] as String? ?? json['from_user_id'] as String? ?? '',
      nickname: json['nickname'] as String? ?? '修友',
      username: json['username'] as String?,
      createdAt: json['created_at'] != null
          ? DateTime.tryParse(json['created_at'] as String)
          : null,
    );
  }
}
