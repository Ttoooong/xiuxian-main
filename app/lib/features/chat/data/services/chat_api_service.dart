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

  Future<ChatMessage> sendMessage(String roomId, String content, {String type = 'text'}) async {
    final response = await _apiClient.post('/messages/rooms/$roomId/messages', data: {
      'content': content,
      'type': type,
    });
    return ChatMessage.fromJson(response.data['data']);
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
  });

  factory ChatMessage.fromJson(Map<String, dynamic> json) => ChatMessage(
    id: json['id'] as String,
    roomId: json['room_id'] as String,
    senderId: json['sender_id'] as String,
    content: json['content'] as String,
    type: json['type'] as String,
    isSystem: (json['is_system'] as num?) == 1,
    createdAt: json['created_at'] as String,
    senderName: json['sender_name'] as String?,
    senderAvatar: json['sender_avatar'] as String?,
  );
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
