import 'dart:convert';
import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/theme/app_theme.dart';

class NotificationApiService {
  final ApiClient _apiClient;

  NotificationApiService(this._apiClient);

  Future<NotificationListResult> getNotifications({
    int limit = 50,
    int offset = 0,
    String? category,
  }) async {
    final response = await _apiClient.get('/notifications', queryParameters: {
      'limit': limit,
      'offset': offset,
      if (category != null) 'category': category,
    });
    return NotificationListResult.fromJson(response.data['data']);
  }

  Future<int> getUnreadCount({String? category}) async {
    final response = await _apiClient.get('/notifications/unread-count', queryParameters: {
      if (category != null) 'category': category,
    });
    return _parseIntField(response.data['data'], 'unread_count');
  }

  Future<Map<String, int>> getUnreadCountByCategory() async {
    final response = await _apiClient.get('/notifications/unread-count/by-category');
    final data = response.data['data'];
    if (data is! Map) return {'all': 0};
    final map = <String, int>{};
    data.forEach((key, value) {
      map[key.toString()] = _toInt(value);
    });
    return map;
  }

  Future<void> markAsRead(String notificationId) async {
    await _apiClient.put('/notifications/$notificationId/read');
  }

  Future<int> markAllAsRead({String? category}) async {
    final response = await _apiClient.put('/notifications/read-all',
        queryParameters: category != null ? {'category': category} : null);
    return _parseIntField(response.data['data'], 'count');
  }

  static int _parseIntField(dynamic data, String field) {
    if (data is! Map) return 0;
    final v = data[field];
    return _toInt(v);
  }

  static int _toInt(dynamic v) {
    if (v == null) return 0;
    if (v is bool) return v ? 1 : 0;
    if (v is int) return v;
    if (v is num) return v.toInt();
    if (v is String) return int.tryParse(v) ?? 0;
    return 0;
  }

  Future<void> deleteNotification(String notificationId) async {
    await _apiClient.delete('/notifications/$notificationId');
  }
}

class NotificationListResult {
  final List<AppNotification> notifications;
  final int unreadCount;

  NotificationListResult({required this.notifications, required this.unreadCount});

  factory NotificationListResult.fromJson(Map<String, dynamic> json) {
    final raw = json['notifications'];
    final list = raw is List
        ? raw.whereType<Map<String, dynamic>>().map(AppNotification.fromJson).toList()
        : <AppNotification>[];
    return NotificationListResult(
      notifications: list,
      unreadCount: NotificationApiService._toInt(json['unread_count']),
    );
  }
}

class AppNotification {
  final String id;
  final String type;
  final String title;
  final String? content;
  final Map<String, dynamic>? data;
  final bool isRead;
  final String createdAt;

  AppNotification({
    required this.id,
    required this.type,
    required this.title,
    this.content,
    this.data,
    required this.isRead,
    required this.createdAt,
  });

  factory AppNotification.fromJson(Map<String, dynamic> json) {
    Map<String, dynamic>? parsedData;
    final rawData = json['data'];
    if (rawData is Map) {
      parsedData = Map<String, dynamic>.from(rawData);
    } else if (rawData is String && rawData.isNotEmpty) {
      try {
        final decoded = jsonDecode(rawData);
        if (decoded is Map) {
          parsedData = Map<String, dynamic>.from(decoded);
        }
      } catch (_) {
        parsedData = null;
      }
    }

    return AppNotification(
      id: json['id']?.toString() ?? '',
      type: json['type']?.toString() ?? 'system',
      title: json['title']?.toString() ?? '',
      content: json['content']?.toString(),
      data: parsedData,
      isRead: NotificationApiService._toInt(json['is_read']) == 1,
      createdAt: json['created_at']?.toString() ?? '',
    );
  }

  AppNotification copyWith({bool? isRead}) => AppNotification(
        id: id,
        type: type,
        title: title,
        content: content,
        data: data,
        isRead: isRead ?? this.isRead,
        createdAt: createdAt,
      );

  IconData get icon {
    switch (type) {
      case 'friend_request': return Icons.person_add;
      case 'friend_accepted': return Icons.group;
      case 'sect_invite': return Icons.group_add;
      case 'sect_announcement': return Icons.campaign;
      case 'achievement_unlocked': return Icons.emoji_events;
      case 'tribulation_reminder': return Icons.flash_on;
      case 'breakthrough_available': return Icons.auto_awesome;
      case 'vip_expiring': return Icons.card_membership;
      case 'system': return Icons.info;
      default: return Icons.notifications;
    }
  }

  Color get color {
    switch (type) {
      case 'friend_request': return Colors.blue;
      case 'friend_accepted': return Colors.green;
      case 'sect_invite': return AppTheme.sectColor;
      case 'sect_announcement': return AppTheme.sectColor;
      case 'achievement_unlocked': return AppTheme.trueQiColor;
      case 'tribulation_reminder': return Colors.red;
      case 'breakthrough_available': return AppTheme.realmColor;
      case 'vip_expiring': return Colors.amber;
      default: return Colors.grey;
    }
  }
}
