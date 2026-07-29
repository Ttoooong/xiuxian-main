import '../../../../core/network/api_client.dart';

class ChatApiService {
  final ApiClient _apiClient;

  ChatApiService(this._apiClient);

  Future<List<ChatRoom>> getRooms() async {
    final response = await _apiClient.get('/messages/rooms');
    final list = response.data['data'] as List;
    return list.map((e) => ChatRoom.fromJson(e)).toList();
  }

  Future<ChatRoom> createPrivateRoom(String friendId) async {
    final response = await _apiClient.post('/messages/rooms/private', data: {'friend_id': friendId});
    return ChatRoom.fromJson(response.data['data']);
  }

  Future<List<ChatMessage>> getMessages(String roomId, {int limit = 50, String? before}) async {
    final response = await _apiClient.get('/messages/rooms/$roomId/messages', queryParameters: {
      'limit': limit,
      if (before != null) 'before': before,
    });
    final list = response.data['data'] as List;
    return list.map((e) => ChatMessage.fromJson(e)).toList();
  }

  Future<ChatMessage> sendMessage(
    String roomId,
    String content, {
    String type = 'text',
    String? clientMsgId,
    String? replyToMessageId,
    String? mediaUrl,
    Map<String, dynamic>? mediaMeta,
  }) async {
    final response = await _apiClient.post('/messages/rooms/$roomId/messages', data: {
      'content': content,
      'type': type,
      if (clientMsgId != null) 'client_msg_id': clientMsgId,
      if (replyToMessageId != null) 'reply_to_message_id': replyToMessageId,
      if (mediaUrl != null) 'media_url': mediaUrl,
      if (mediaMeta != null) 'media_meta': mediaMeta,
    });
    return ChatMessage.fromJson(response.data['data']);
  }

  /// 撤回消息（仅 sender，2 分钟内）
  Future<ChatMessage> recallMessage(String roomId, String messageId) async {
    final response = await _apiClient.post('/messages/$messageId/recall');
    return ChatMessage.fromJson(response.data['data']);
  }

  /// 编辑消息（仅 sender，2 分钟内）
  Future<ChatMessage> editMessage(String roomId, String messageId, String newContent) async {
    final response = await _apiClient.put('/messages/$messageId', data: {'content': newContent});
    return ChatMessage.fromJson(response.data['data']);
  }

  /// 搜索消息
  Future<List<ChatMessage>> searchMessages(String keyword, {String? roomId, int limit = 50, int offset = 0}) async {
    final response = await _apiClient.get('/messages/search', queryParameters: {
      'q': keyword,
      if (roomId != null) 'roomId': roomId,
      'limit': limit,
      'offset': offset,
    });
    final list = response.data['data'] as List;
    return list.map((e) => ChatMessage.fromJson(e)).toList();
  }

  /// 未读统计
  Future<({int total, Map<String, int> byRoom})> getUnreadStats() async {
    final response = await _apiClient.get('/messages/unread-count');
    final data = response.data['data'] as Map<String, dynamic>;
    final total = (data['total'] as num?)?.toInt() ?? 0;
    final byRoomRaw = data['by_room'] as Map<String, dynamic>? ?? {};
    final byRoom = byRoomRaw.map((k, v) => MapEntry(k, (v as num).toInt()));
    return (total: total, byRoom: byRoom);
  }

  /// 批量删除
  Future<int> deleteMessages(List<String> ids) async {
    final response = await _apiClient.delete('/messages', data: {'ids': ids});
    return (response.data['data']['deleted'] as num?)?.toInt() ?? 0;
  }

  /// 举报
  Future<String> reportMessage(String messageId, String reason) async {
    final response = await _apiClient.post('/messages/$messageId/report', data: {'reason': reason});
    return response.data['data']['report_id'] as String;
  }

  /// 多端同步
  Future<List<dynamic>> syncRooms() async {
    final response = await _apiClient.post('/messages/sync');
    return (response.data['data']['rooms'] as List?) ?? [];
  }

  /// 拉取离线消息
  Future<List<dynamic>> fetchOffline() async {
    final response = await _apiClient.get('/messages/offline');
    return (response.data['data'] as List?) ?? [];
  }

  Future<ChatRoom> getSectRoom(String sectId) async {
    final response = await _apiClient.get('/messages/sect/$sectId/room');
    return ChatRoom.fromJson(response.data['data']);
  }

  Future<List<SectAnnouncement>> getSectAnnouncements(String sectId, {int limit = 20}) async {
    final response = await _apiClient.get('/messages/sect/$sectId/announcements', queryParameters: {'limit': limit});
    final list = response.data['data'] as List;
    return list.map((e) => SectAnnouncement.fromJson(e)).toList();
  }

  Future<SectAnnouncement> createAnnouncement(String sectId, String title, String content, {bool pinned = false}) async {
    final response = await _apiClient.post('/messages/sect/$sectId/announcements', data: {
      'title': title,
      'content': content,
      'pinned': pinned,
    });
    return SectAnnouncement.fromJson(response.data['data']);
  }

  Future<void> deleteAnnouncement(String sectId, String announcementId) async {
    await _apiClient.delete('/messages/sect/$sectId/announcements/$announcementId');
  }

  /// 公告已读
  Future<void> markAnnouncementRead(String sectId, String announcementId) async {
    await _apiClient.post('/messages/sect/$sectId/announcements/$announcementId/read');
  }
}

class ChatRoom {
  final String id;
  final String type;
  final String? name;
  final String? sectId;
  final String? lastMessage;
  final String? lastMessageAt;
  final int unreadCount;
  final String? peerName;
  final String? peerAvatar;
  final String? peerId;

  ChatRoom({
    required this.id,
    required this.type,
    this.name,
    this.sectId,
    this.lastMessage,
    this.lastMessageAt,
    this.unreadCount = 0,
    this.peerName,
    this.peerAvatar,
    this.peerId,
  });

  factory ChatRoom.fromJson(Map<String, dynamic> json) => ChatRoom(
    id: json['id'] as String,
    type: json['type'] as String,
    name: json['name'] as String?,
    sectId: json['sect_id'] as String?,
    lastMessage: json['last_message'] as String?,
    lastMessageAt: json['last_message_at'] as String?,
    unreadCount: (json['unread_count'] as num?)?.toInt() ?? 0,
    peerName: json['peer_name'] as String?,
    peerAvatar: json['peer_avatar'] as String?,
    peerId: json['peer_id'] as String?,
  );
}

class ChatMessage {
  final String id;
  final String roomId;
  final String senderId;
  final String content;
  final String type;
  final bool isSystem;
  final String createdAt;
  final String? senderName;
  final String? senderAvatar;
  final String? editedAt;
  final String? recalledAt;
  final String? clientMsgId;
  final String? replyToMessageId;
  final String? mediaUrl;
  final Map<String, dynamic>? mediaMeta;
  final List<String>? mentions;
  final List<ReactionGroupModel>? reactions;

  ChatMessage({
    required this.id,
    required this.roomId,
    required this.senderId,
    required this.content,
    required this.type,
    this.isSystem = false,
    required this.createdAt,
    this.senderName,
    this.senderAvatar,
    this.editedAt,
    this.recalledAt,
    this.clientMsgId,
    this.replyToMessageId,
    this.mediaUrl,
    this.mediaMeta,
    this.mentions,
    this.reactions,
  });

  bool get isRecalled => recalledAt != null && recalledAt!.isNotEmpty;
  bool get isEdited => editedAt != null && editedAt!.isNotEmpty;

  factory ChatMessage.fromJson(Map<String, dynamic> json) {
    final rawReactions = json['reactions'];
    final reactions = rawReactions is List
        ? rawReactions
            .whereType<Map>()
            .map((e) => ReactionGroupModel.fromJson(Map<String, dynamic>.from(e)))
            .toList()
        : null;
    final mentionsRaw = json['mentions'];
    final mentions = mentionsRaw is List
        ? mentionsRaw.whereType<String>().toList()
        : null;
    return ChatMessage(
      id: json['id'].toString(),
      roomId: json['room_id'].toString(),
      senderId: json['sender_id'].toString(),
      content: json['content']?.toString() ?? '',
      type: json['type']?.toString() ?? 'text',
      isSystem: (json['is_system'] as num?) == 1,
      createdAt: json['created_at']?.toString() ?? '',
      senderName: json['sender_name']?.toString(),
      senderAvatar: json['sender_avatar']?.toString(),
      editedAt: json['edited_at']?.toString(),
      recalledAt: json['recalled_at']?.toString(),
      clientMsgId: json['client_msg_id']?.toString(),
      replyToMessageId: json['reply_to_message_id']?.toString(),
      mediaUrl: json['media_url']?.toString(),
      mediaMeta: json['media_meta'] is Map ? Map<String, dynamic>.from(json['media_meta']) : null,
      mentions: mentions,
      reactions: reactions,
    );
  }

  ChatMessage copyWith({
    String? content,
    String? editedAt,
    String? recalledAt,
    List<ReactionGroupModel>? reactions,
  }) {
    return ChatMessage(
      id: id, roomId: roomId, senderId: senderId,
      content: content ?? this.content,
      type: type, isSystem: isSystem, createdAt: createdAt,
      senderName: senderName, senderAvatar: senderAvatar,
      editedAt: editedAt ?? this.editedAt,
      recalledAt: recalledAt ?? this.recalledAt,
      clientMsgId: clientMsgId, replyToMessageId: replyToMessageId,
      mediaUrl: mediaUrl, mediaMeta: mediaMeta,
      mentions: mentions, reactions: reactions ?? this.reactions,
    );
  }
}

class ReactionGroupModel {
  final String emoji;
  final int count;
  final List<String> userIds;

  ReactionGroupModel({required this.emoji, required this.count, required this.userIds});

  factory ReactionGroupModel.fromJson(Map<String, dynamic> json) {
    return ReactionGroupModel(
      emoji: json['emoji']?.toString() ?? '',
      count: (json['count'] as num?)?.toInt() ?? 0,
      userIds: (json['user_ids'] as List?)?.whereType<String>().toList() ?? [],
    );
  }
}

class SectAnnouncement {
  final String id;
  final String sectId;
  final String authorId;
  final String title;
  final String content;
  final bool pinned;
  final String createdAt;
  final String? authorName;

  SectAnnouncement({
    required this.id,
    required this.sectId,
    required this.authorId,
    required this.title,
    required this.content,
    this.pinned = false,
    required this.createdAt,
    this.authorName,
  });

  factory SectAnnouncement.fromJson(Map<String, dynamic> json) => SectAnnouncement(
    id: json['id'] as String,
    sectId: json['sect_id'] as String,
    authorId: json['author_id'] as String,
    title: json['title'] as String,
    content: json['content'] as String,
    pinned: (json['pinned'] as num?) == 1,
    createdAt: json['created_at'] as String,
    authorName: json['author_name'] as String?,
  );
}
