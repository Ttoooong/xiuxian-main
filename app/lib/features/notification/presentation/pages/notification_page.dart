import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../data/services/notification_api_service.dart';
import '../../../../l10n/translations.dart';


class NotificationPage extends StatefulWidget {
  const NotificationPage({super.key});

  @override
  State<NotificationPage> createState() => _NotificationPageState();
}

class _NotificationPageState extends State<NotificationPage> {
  final _notificationService = GetIt.I<NotificationApiService>();
  List<AppNotification> _notifications = [];
  int _unreadCount = 0;
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadNotifications();
  }

  Future<void> _loadNotifications() async {
    setState(() => _isLoading = true);
    try {
      final result = await _notificationService.getNotifications();
      if (!mounted) return;
      setState(() {
        _notifications = result.notifications;
        _unreadCount = result.unreadCount;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _isLoading = false);
    }
  }

  Future<void> _markAllRead() async {
    try {
      final count = await _notificationService.markAllAsRead();
      if (!mounted) return;
      setState(() {
        _notifications = _notifications.map((n) => AppNotification(
          id: n.id, type: n.type, title: n.title,
          content: n.content, data: n.data, isRead: true, createdAt: n.createdAt,
        )).toList();
        _unreadCount = 0;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('已标记 \$count 条\${t('notification.title')}为已读')),
      );
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('标记已读失败，请 ${t('common.retry')}')),
        );
      }
    }
  }

  Future<void> _markRead(AppNotification notification) async {
    if (notification.isRead) return;
    try {
      await _notificationService.markAsRead(notification.id);
      if (!mounted) return;
      setState(() {
        _unreadCount = _unreadCount > 0 ? _unreadCount - 1 : 0;
      });
      if (mounted) _loadNotifications();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('标记已读失败，请 ${t('common.retry')}')),
        );
      }
    }
  }

  String _formatTime(String dateStr) {
    final date = DateTime.tryParse(dateStr);
    if (date == null) return '';
    final now = DateTime.now();
    final diff = now.difference(date);
    if (diff.inMinutes < 1) return '刚刚';
    if (diff.inMinutes < 60) return '${diff.inMinutes}分钟前';
    if (diff.inHours < 24) return '${diff.inHours}小时前';
    if (diff.inDays < 7) return '${diff.inDays}天前';
    return '${date.month}/${date.day}';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(t('notification.title')),
        actions: [
          if (_unreadCount > 0)
            TextButton(
              onPressed: _markAllRead,
              child: Text('${t('common.all')} 已读'),
            ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _notifications.isEmpty
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.notifications_off, size: 64, color: Colors.grey.shade400),
                      const SizedBox(height: 16),
                      Text('暂无 ${t('notification.title')}', style: TextStyle(fontSize: 16, color: Colors.grey.shade600)),
                    ],
                  ),
                )
              : RefreshIndicator(
                  onRefresh: _loadNotifications,
                  child: ListView.builder(
                    // ignore: deprecated_member_use
                    cacheExtent: 200,
                    itemCount: _notifications.length,
                    itemBuilder: (context, index) {
                      final notif = _notifications[index];
                      return _buildNotificationItem(notif);
                    },
                  ),
                ),
    );
  }

  Widget _buildNotificationItem(AppNotification notif) {
    return Dismissible(
      key: Key(notif.id),
      direction: DismissDirection.endToStart,
      onDismissed: (_) async {
        await _notificationService.deleteNotification(notif.id);
        _loadNotifications();
      },
      background: Container(
        color: Colors.red,
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.only(right: 20),
        child: const Icon(Icons.delete, color: Colors.white),
      ),
      child: ListTile(
        leading: Container(
          width: 44,
          height: 44,
          decoration: BoxDecoration(
            color: notif.color.withValues(alpha:notif.isRead ? 0.05 : 0.15),
            shape: BoxShape.circle,
          ),
          child: Icon(notif.icon, color: notif.isRead ? Colors.grey : notif.color, size: 22),
        ),
        title: Text(
          notif.title,
          style: TextStyle(
            fontWeight: notif.isRead ? FontWeight.normal : FontWeight.bold,
            color: notif.isRead ? Colors.grey : null,
          ),
        ),
        subtitle: notif.content != null
            ? Text(notif.content!, style: TextStyle(color: Colors.grey.shade600, fontSize: 13), maxLines: 2, overflow: TextOverflow.ellipsis)
            : null,
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(_formatTime(notif.createdAt), style: TextStyle(fontSize: 11, color: Colors.grey.shade500)),
            if (!notif.isRead)
              Container(width: 8, height: 8, decoration: const BoxDecoration(color: AppTheme.realmColor, shape: BoxShape.circle)),
          ],
        ),
        onTap: () => _markRead(notif),
      ),
    );
  }
}
