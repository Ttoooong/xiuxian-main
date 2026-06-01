import 'dart:convert';
import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/theme/app_theme.dart';

class NotificationApiService {
  final ApiClient _apiClient;

  NotificationApiService(this._apiClient);

  Future<NotificationListResult> getNotifications({int limit = 50, int offset = 0}) async {
    final response = await _apiClient.get('/notifications', queryParameters: {
      'limit': limit,
      'offset': offset,
    });
    return NotificationListResult.fromJson(response.data['data']);
  }

  Future<int> getUnreadCount() async {
    final response = await _apiClient.get('/notifications/unread-count');
    return response.data['data']['unread_count'] as int;
  }

  Future<void> markAsRead(String notificationId) async {
    await _apiClient.put('/notifications/$notificationId/read');
  }

  Future<int> markAllAsRead() async {
    final response = await _apiClient.put('/notifications/read-all');
    return response.data['data']['count'] as int;
  }

  Future<void> deleteNotification(String notificationId) async {
    await _apiClient.delete('/notifications/$notificationId');
  }
}

class NotificationListResult {
  final List<AppNotification> notifications;
  final int unreadCount;

  NotificationListResult({required this.notifications, required this.unreadCount});

  factory NotificationListResult.fromJson(Map<String, dynamic> json) => NotificationListResult(
    notifications: (json['notifications'] as List).map((e) => AppNotification.fromJson(e)).toList(),
    unreadCount: json['unread_count'] as int,
  );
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

  factory AppNotification.fromJson(Map<String, dynamic> json) => AppNotification(
    id: json['id'] as String,
    type: json['type'] as String,
    title: json['title'] as String,
    content: json['content'] as String?,
    data: json['data'] != null
        ? (json['data'] is String ? jsonDecode(json['data'] as String) as Map<String, dynamic> : Map<String, dynamic>.from(json['data'] as Map))
        : null,
    isRead: (json['is_read'] as num) == 1,
    createdAt: json['created_at'] as String,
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
