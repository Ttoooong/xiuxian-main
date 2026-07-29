import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/network/ws_client.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_state.dart';
import '../../../../core/di/injection.dart';
import '../../../../l10n/translations.dart';

/// 全局通知 toast 监听器
///
/// 仅在 [AuthAuthenticated] 状态下弹通知 toast，
/// 登录页（AuthUnauthenticated）期间静默。
class NotificationToastListener extends StatefulWidget {
  final Widget child;

  const NotificationToastListener({super.key, required this.child});

  @override
  State<NotificationToastListener> createState() => _NotificationToastListenerState();
}

class _NotificationToastListenerState extends State<NotificationToastListener> {
  final WsClient _wsClient = getIt<WsClient>();
  StreamSubscription? _wsSub;

  @override
  void initState() {
    super.initState();
    _wsSub = _wsClient.events.listen(_onWsEvent);
  }

  void _onWsEvent(WsEvent event) {
    if (event is NotificationReceived) {
      final authState = context.read<AuthBloc>().state;
      if (authState is AuthAuthenticated) {
        _showToast(event.data);
      }
    }
  }

  void _showToast(Map<String, dynamic> data) {
    final title = data['title']?.toString() ?? t('notification.title');
    final body = data['body']?.toString() ?? data['preview']?.toString() ?? '';

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (title.isNotEmpty)
              Text(title, style: const TextStyle(fontWeight: FontWeight.bold)),
            if (body.isNotEmpty) Text(body),
          ],
        ),
        behavior: SnackBarBehavior.floating,
        duration: const Duration(seconds: 4),
        margin: const EdgeInsets.fromLTRB(12, 0, 12, 12),
      ),
    );
  }

  @override
  void dispose() {
    _wsSub?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}