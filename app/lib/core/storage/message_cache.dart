import 'dart:async';
import 'dart:convert';

import 'package:hive_flutter/hive_flutter.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../network/ws_client.dart';

/// 消息发送状态（本地缓存专用，服务端不感知）
enum MessageStatus {
  /// 本地刚构造，尚未发送到服务端
  sending,

  /// 已收到 ack，服务端持久化成功
  sent,

  /// 重试达到上限，标记死信
  dead,
}

/// Hive 中存储的消息实体（扁平 map，避免 TypeAdapter 样板）
///
/// 字段选择标准：服务端 ChatMessageData 全部字段 + 客户端扩展字段。
/// id 优先用 serverMsgId，没有则用 clientMsgId（保证唯一性）。
class MessageEntity {
  /// 主键：serverMsgId ?? 'local:$clientMsgId'
  final String id;

  final String roomId;
  final String senderId;
  final String content;
  final String type;
  final String status; // 'sending' | 'sent' | 'dead'
  final String createdAt;
  final String? editedAt;
  final String? recalledAt;
  final String? clientMsgId;
  final String? replyToMessageId;
  final String? mediaUrl;
  final String? mediaMetaJson;
  final String? senderName;
  final String? senderAvatar;
  final String? lastModifiedAt;

  /// 写盘时间戳（用于 LRU 淘汰）
  final int cachedAtMs;

  MessageEntity({
    required this.id,
    required this.roomId,
    required this.senderId,
    required this.content,
    required this.type,
    required this.status,
    required this.createdAt,
    this.editedAt,
    this.recalledAt,
    this.clientMsgId,
    this.replyToMessageId,
    this.mediaUrl,
    this.mediaMetaJson,
    this.senderName,
    this.senderAvatar,
    this.lastModifiedAt,
    int? cachedAtMs,
  }) : cachedAtMs = cachedAtMs ?? DateTime.now().millisecondsSinceEpoch;

  Map<String, dynamic> toMap() => {
        'id': id,
        'roomId': roomId,
        'senderId': senderId,
        'content': content,
        'type': type,
        'status': status,
        'createdAt': createdAt,
        'editedAt': editedAt,
        'recalledAt': recalledAt,
        'clientMsgId': clientMsgId,
        'replyToMessageId': replyToMessageId,
        'mediaUrl': mediaUrl,
        'mediaMetaJson': mediaMetaJson,
        'senderName': senderName,
        'senderAvatar': senderAvatar,
        'lastModifiedAt': lastModifiedAt,
        'cachedAtMs': cachedAtMs,
      };

  factory MessageEntity.fromMap(Map<dynamic, dynamic> raw) {
    final m = Map<String, dynamic>.from(raw);
    return MessageEntity(
      id: m['id']?.toString() ?? '',
      roomId: m['roomId']?.toString() ?? '',
      senderId: m['senderId']?.toString() ?? '',
      content: m['content']?.toString() ?? '',
      type: m['type']?.toString() ?? 'text',
      status: m['status']?.toString() ?? 'sent',
      createdAt: m['createdAt']?.toString() ?? '',
      editedAt: m['editedAt']?.toString(),
      recalledAt: m['recalledAt']?.toString(),
      clientMsgId: m['clientMsgId']?.toString(),
      replyToMessageId: m['replyToMessageId']?.toString(),
      mediaUrl: m['mediaUrl']?.toString(),
      mediaMetaJson: m['mediaMetaJson']?.toString(),
      senderName: m['senderName']?.toString(),
      senderAvatar: m['senderAvatar']?.toString(),
      lastModifiedAt: m['lastModifiedAt']?.toString(),
      cachedAtMs: (m['cachedAtMs'] as int?) ?? DateTime.now().millisecondsSinceEpoch,
    );
  }

  MessageEntity copyWith({
    String? id,
    String? content,
    String? status,
    String? editedAt,
    String? recalledAt,
    String? mediaUrl,
    String? mediaMetaJson,
    String? lastModifiedAt,
  }) =>
      MessageEntity(
        id: id ?? this.id,
        roomId: roomId,
        senderId: senderId,
        content: content ?? this.content,
        type: type,
        status: status ?? this.status,
        createdAt: createdAt,
        editedAt: editedAt ?? this.editedAt,
        recalledAt: recalledAt ?? this.recalledAt,
        clientMsgId: clientMsgId,
        replyToMessageId: replyToMessageId,
        mediaUrl: mediaUrl ?? this.mediaUrl,
        mediaMetaJson: mediaMetaJson ?? this.mediaMetaJson,
        senderName: senderName,
        senderAvatar: senderAvatar,
        lastModifiedAt: lastModifiedAt ?? this.lastModifiedAt,
        cachedAtMs: cachedAtMs,
      );

  ChatMessageData toChatMessageData() => ChatMessageData(
        id: id.startsWith('local:') ? id.substring(6) : id,
        roomId: roomId,
        senderId: senderId,
        content: content,
        type: type,
        senderName: senderName,
        senderAvatar: senderAvatar,
        createdAt: createdAt,
        editedAt: editedAt,
        recalledAt: recalledAt,
        clientMsgId: clientMsgId,
        replyToMessageId: replyToMessageId,
        mediaUrl: mediaUrl,
        mediaMeta: mediaMetaJson == null
            ? null
            : Map<String, dynamic>.from(jsonDecode(mediaMetaJson!) as Map),
      );
}

/// 房间列表预览（最新一条消息 + 未读 + 元信息）
class RoomPreviewEntity {
  final String roomId;
  final String roomType;
  final String? roomName;
  final String? sectId;
  final String? lastMessage;
  final String? lastMessageAt;
  final int unreadCount;
  final String? peerName;
  final String? peerAvatar;
  final String? peerId;

  RoomPreviewEntity({
    required this.roomId,
    required this.roomType,
    this.roomName,
    this.sectId,
    this.lastMessage,
    this.lastMessageAt,
    this.unreadCount = 0,
    this.peerName,
    this.peerAvatar,
    this.peerId,
  });

  Map<String, dynamic> toMap() => {
        'roomId': roomId,
        'roomType': roomType,
        'roomName': roomName,
        'sectId': sectId,
        'lastMessage': lastMessage,
        'lastMessageAt': lastMessageAt,
        'unreadCount': unreadCount,
        'peerName': peerName,
        'peerAvatar': peerAvatar,
        'peerId': peerId,
      };

  factory RoomPreviewEntity.fromMap(Map<dynamic, dynamic> raw) {
    final m = Map<String, dynamic>.from(raw);
    return RoomPreviewEntity(
      roomId: m['roomId']?.toString() ?? '',
      roomType: m['roomType']?.toString() ?? 'private',
      roomName: m['roomName']?.toString(),
      sectId: m['sectId']?.toString(),
      lastMessage: m['lastMessage']?.toString(),
      lastMessageAt: m['lastMessageAt']?.toString(),
      unreadCount: (m['unreadCount'] as int?) ?? 0,
      peerName: m['peerName']?.toString(),
      peerAvatar: m['peerAvatar']?.toString(),
      peerId: m['peerId']?.toString(),
    );
  }
}

/// 本地消息缓存
///
/// 职责：
/// 1. Hive 持久化最近的消息（每房间上限 100 条）
/// 2. Hive 持久化房间列表（含最新消息预览）
/// 3. 提供 status 转换（sending → sent → dead）
/// 4. 退到后台时 flush（立即落盘）
class MessageCache {
  MessageCache._internal();
  static final MessageCache instance = MessageCache._internal();

  static const String _boxMessages = 'chat_messages_v1';
  static const String _boxRooms = 'chat_rooms_v1';
  static const int _maxPerRoom = 100;

  bool _initialized = false;
  Box<Map>? _msgBox;
  Box<Map>? _roomBox;

  /// Hive 初始化（启动时调用）
  Future<void> init() async {
    if (_initialized) return;
    await Hive.initFlutter();
    _msgBox = await Hive.openBox<Map>(_boxMessages);
    _roomBox = await Hive.openBox<Map>(_boxRooms);
    _initialized = true;
  }

  bool get isReady => _initialized && _msgBox != null && _roomBox != null;

  /// 测试/调试用：注入 mock box
  void debugSetBoxes({required Box<Map> messages, required Box<Map> rooms}) {
    _msgBox = messages;
    _roomBox = rooms;
    _initialized = true;
  }

  // ==================== 消息 CRUD ====================

  /// 保存（新建或覆盖）
  Future<void> save(MessageEntity msg) async {
    if (!isReady) return;
    await _msgBox!.put(_keyOf(msg.roomId, msg.id), msg.toMap());
    await _enforceRoomLimit(msg.roomId);
  }

  /// 批量保存（用于初次拉取服务端历史）
  Future<void> saveBatch(List<MessageEntity> msgs) async {
    if (!isReady || msgs.isEmpty) return;
    final entries = <String, Map<String, dynamic>>{};
    for (final m in msgs) {
      entries[_keyOf(m.roomId, m.id)] = m.toMap();
    }
    await _msgBox!.putAll(entries);
    final roomIds = msgs.map((m) => m.roomId).toSet();
    for (final rid in roomIds) {
      await _enforceRoomLimit(rid);
    }
  }

  /// 标记已送达：status=sent, id 由 clientMsgId 升级到 serverMsgId
  Future<void> markSent({
    required String clientMsgId,
    required String serverMsgId,
    required String roomId,
    required String createdAt,
  }) async {
    if (!isReady) return;
    final localKey = _keyOf(roomId, 'local:$clientMsgId');
    final old = _msgBox!.get(localKey);
    if (old == null) return;
    final entity = MessageEntity.fromMap(old);
    await _msgBox!.delete(localKey);
    await _msgBox!.put(
      _keyOf(roomId, serverMsgId),
      entity.copyWith(
        status: MessageStatus.sent.name,
        id: serverMsgId,
        lastModifiedAt: createdAt,
      ).toMap(),
    );
    await _enforceRoomLimit(roomId);
  }

  /// 标记死信
  Future<void> markDead({required String clientMsgId, required String roomId}) async {
    if (!isReady) return;
    final key = _keyOf(roomId, 'local:$clientMsgId');
    final old = _msgBox!.get(key);
    if (old == null) return;
    final entity = MessageEntity.fromMap(old);
    await _msgBox!.put(
      key,
      entity.copyWith(status: MessageStatus.dead.name).toMap(),
    );
  }

  /// 全局扫描（用于 WS 死信通知——payload 不含 roomId）
  Future<void> markDeadByClientMsgId(String clientMsgId) async {
    if (!isReady) return;
    for (final key in _msgBox!.keys) {
      final raw = _msgBox!.get(key);
      if (raw == null) continue;
      if (raw['clientMsgId']?.toString() == clientMsgId) {
        final entity = MessageEntity.fromMap(raw);
        await _msgBox!.put(
          key,
          entity.copyWith(status: MessageStatus.dead.name).toMap(),
        );
        return;
      }
    }
  }

  /// 编辑消息
  Future<void> updateContent({
    required String roomId,
    required String messageId,
    required String newContent,
    required String editedAt,
  }) async {
    if (!isReady) return;
    final key = _keyOf(roomId, messageId);
    final old = _msgBox!.get(key);
    if (old == null) return;
    final entity = MessageEntity.fromMap(old);
    await _msgBox!.put(
      key,
      entity.copyWith(content: newContent, editedAt: editedAt, lastModifiedAt: editedAt).toMap(),
    );
  }

  /// 撤回
  Future<void> markRecalled({
    required String roomId,
    required String messageId,
    required String recalledAt,
  }) async {
    if (!isReady) return;
    final key = _keyOf(roomId, messageId);
    final old = _msgBox!.get(key);
    if (old == null) return;
    final entity = MessageEntity.fromMap(old);
    await _msgBox!.put(
      key,
      entity
          .copyWith(content: '此消息已被撤回', recalledAt: recalledAt, lastModifiedAt: recalledAt)
          .toMap(),
    );
  }

  /// 获取房间消息（按 createdAt 升序，最多 limit 条）
  Future<List<MessageEntity>> getByRoom(String roomId, {int limit = _maxPerRoom}) async {
    if (!isReady) return [];
    final list = _msgBox!.values
        .map(MessageEntity.fromMap)
        .where((m) => m.roomId == roomId)
        .toList()
      ..sort((a, b) => a.createdAt.compareTo(b.createdAt));
    if (list.length > limit) {
      return list.sublist(list.length - limit);
    }
    return list;
  }

  /// 增量拉取时按 clientMsgId 找一条
  Future<MessageEntity?> findByClientMsgId(String roomId, String clientMsgId) async {
    if (!isReady) return null;
    final key = _keyOf(roomId, 'local:$clientMsgId');
    final raw = _msgBox!.get(key);
    if (raw == null) return null;
    return MessageEntity.fromMap(raw);
  }

  /// 清空某个房间的缓存
  Future<void> clearRoom(String roomId) async {
    if (!isReady) return;
    final keys = _msgBox!.keys.where((k) => k.toString().startsWith('$roomId::')).toList();
    await _msgBox!.deleteAll(keys);
  }

  /// 全部清空（logout）
  Future<void> clearAll() async {
    if (!isReady) return;
    await _msgBox!.clear();
    await _roomBox!.clear();
  }

  /// 强制立即落盘
  Future<void> flush() async {
    if (!isReady) return;
    await _msgBox!.flush();
    await _roomBox!.flush();
  }

  // ==================== 房间列表 ====================

  Future<void> saveRoomList(List<RoomPreviewEntity> rooms) async {
    if (!isReady) return;
    final entries = <String, Map<String, dynamic>>{
      for (final r in rooms) r.roomId: r.toMap(),
    };
    await _roomBox!.clear();
    await _roomBox!.putAll(entries);
  }

  Future<void> updateRoomLastMessage(String roomId, {required String preview, String? at}) async {
    if (!isReady) return;
    final raw = _roomBox!.get(roomId);
    if (raw == null) return;
    final r = RoomPreviewEntity.fromMap(raw);
    await _roomBox!.put(
      roomId,
      r.toMap()
        ..['lastMessage'] = preview
        ..['lastMessageAt'] = at ?? DateTime.now().toIso8601String(),
    );
  }

  Future<void> updateRoomUnread(String roomId, int count) async {
    if (!isReady) return;
    final raw = _roomBox!.get(roomId);
    if (raw == null) return;
    final r = RoomPreviewEntity.fromMap(raw);
    await _roomBox!.put(roomId, r.toMap()..['unreadCount'] = count);
  }

  Future<List<RoomPreviewEntity>> getRoomList() async {
    if (!isReady) return [];
    return _roomBox!.values.map(RoomPreviewEntity.fromMap).toList()
      ..sort((a, b) {
        final aTs = a.lastMessageAt ?? '';
        final bTs = b.lastMessageAt ?? '';
        return bTs.compareTo(aTs);
      });
  }

  // ==================== 兼容老 API（保留 transient 内存缓存接口）===================

  /// 内存缓存（volatile，仅进程内）
  final Map<String, List<Map<String, dynamic>>> _cache = {};

  void cacheMessages(String roomId, List<Map<String, dynamic>> messages) {
    final existing = _cache.putIfAbsent(roomId, () => []);
    final ids = existing.map((m) => m['id']?.toString()).toSet();
    for (final msg in messages) {
      final id = msg['id']?.toString();
      if (id != null && !ids.contains(id)) {
        existing.add(msg);
        ids.add(id);
      }
    }
    existing.sort((a, b) {
      final aTs = a['created_at']?.toString() ?? '';
      final bTs = b['created_at']?.toString() ?? '';
      return aTs.compareTo(bTs);
    });
    if (existing.length > _maxPerRoom) {
      _cache[roomId] = existing.sublist(existing.length - _maxPerRoom);
    }
  }

  void addMessage(String roomId, Map<String, dynamic> message) {
    final list = _cache.putIfAbsent(roomId, () => []);
    final id = message['id']?.toString();
    if (list.any((m) => m['id']?.toString() == id)) return;
    list.add(message);
    if (list.length > _maxPerRoom) list.removeAt(0);
  }

  void updateMessage(String roomId, String messageId, Map<String, dynamic> updated) {
    final list = _cache[roomId];
    if (list == null) return;
    final idx = list.indexWhere((m) => m['id']?.toString() == messageId);
    if (idx >= 0) list[idx] = updated;
  }

  List<Map<String, dynamic>> getCachedMessages(String roomId) =>
      List.from(_cache[roomId] ?? []);

  void clearRoomLegacy(String roomId) {
    _cache.remove(roomId);
  }

  void clearAllLegacy() {
    _cache.clear();
  }

  // ==================== 同步位置（兼容 SharedPreferences）====================

  static const String _syncIdPrefix = 'last_sync_message_id_';

  Future<void> saveSyncId(String roomId, String messageId) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('$_syncIdPrefix$roomId', messageId);
  }

  Future<String?> getSyncId(String roomId) async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('$_syncIdPrefix$roomId');
  }

  Future<void> clearAllSyncIds() async {
    final prefs = await SharedPreferences.getInstance();
    for (final key in prefs.getKeys().where((k) => k.startsWith(_syncIdPrefix))) {
      await prefs.remove(key);
    }
  }

  // ==================== 内部 ====================

  String _keyOf(String roomId, String id) => '$roomId::$id';

  Future<void> _enforceRoomLimit(String roomId) async {
    if (!isReady) return;
    final all = _msgBox!.values
        .map(MessageEntity.fromMap)
        .where((m) => m.roomId == roomId)
        .toList()
      ..sort((a, b) => a.cachedAtMs.compareTo(b.cachedAtMs));
    if (all.length > _maxPerRoom) {
      final toDelete = all.take(all.length - _maxPerRoom).map((m) => _keyOf(m.roomId, m.id));
      await _msgBox!.deleteAll(toDelete);
    }
  }
}

/// 全局单例（向后兼容老 API）
final MessageCache messageCache = MessageCache.instance;

/// 把 ChatMessageData 转 MessageEntity 工厂
MessageEntity chatMessageDataToEntity(
  ChatMessageData data, {
  MessageStatus status = MessageStatus.sent,
  String? lastModifiedAt,
}) {
  final key = data.id.isNotEmpty ? data.id : 'local:${data.clientMsgId ?? ''}';
  return MessageEntity(
    id: key,
    roomId: data.roomId,
    senderId: data.senderId,
    content: data.content,
    type: data.type,
    status: status.name,
    createdAt: data.createdAt,
    editedAt: data.editedAt,
    recalledAt: data.recalledAt,
    clientMsgId: data.clientMsgId,
    replyToMessageId: data.replyToMessageId,
    mediaUrl: data.mediaUrl,
    mediaMetaJson: data.mediaMeta == null ? null : jsonEncode(data.mediaMeta),
    senderName: data.senderName,
    senderAvatar: data.senderAvatar,
    lastModifiedAt: lastModifiedAt,
  );
}