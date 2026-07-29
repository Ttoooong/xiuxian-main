import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Unified snackbar helpers.
enum SnackbarType { success, error, warning, info }

class _SnackbarConfig {
  final IconData icon;
  final Color color;
  const _SnackbarConfig(this.icon, this.color);
}

class AppSnackbar {
  AppSnackbar._();

  static const _configs = {
    SnackbarType.success: _SnackbarConfig(Icons.check_circle, AppTheme.successColor),
    SnackbarType.error: _SnackbarConfig(Icons.error, Color(0xFFE53935)),
    SnackbarType.warning: _SnackbarConfig(Icons.warning_amber_rounded, Colors.orange),
    SnackbarType.info: _SnackbarConfig(Icons.info_outline, AppTheme.primaryColor),
  };

  static SnackBar _build(String message, SnackbarType type, {String? actionLabel, VoidCallback? onAction}) {
    final config = _configs[type]!;
    return SnackBar(
      content: Row(
        children: [
          Icon(config.icon, color: Colors.white, size: 20),
          const SizedBox(width: 12),
          Expanded(child: Text(message, style: const TextStyle(color: Colors.white))),
        ],
      ),
      backgroundColor: config.color,
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      margin: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      duration: const Duration(seconds: 3),
      action: actionLabel != null && onAction != null
          ? SnackBarAction(label: actionLabel, textColor: Colors.white, onPressed: onAction)
          : null,
    );
  }

  static void show(BuildContext context, String message) {
    ScaffoldMessenger.of(context).showSnackBar(_build(message, SnackbarType.info));
  }

  static void success(BuildContext context, String message) {
    ScaffoldMessenger.of(context).showSnackBar(_build(message, SnackbarType.success));
  }

  static void error(BuildContext context, String message) {
    ScaffoldMessenger.of(context).showSnackBar(_build(message, SnackbarType.error));
  }

  static void warning(BuildContext context, String message) {
    ScaffoldMessenger.of(context).showSnackBar(_build(message, SnackbarType.warning));
  }

  static void info(BuildContext context, String message) {
    ScaffoldMessenger.of(context).showSnackBar(_build(message, SnackbarType.info));
  }

  static void showWithAction(BuildContext context, String message, String actionLabel, VoidCallback onAction) {
    ScaffoldMessenger.of(context).showSnackBar(_build(message, SnackbarType.info, actionLabel: actionLabel, onAction: onAction));
  }
}