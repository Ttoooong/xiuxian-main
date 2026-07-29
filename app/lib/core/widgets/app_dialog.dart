import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Reusable dialog builders with consistent styling.
enum DialogType { info, success, warning, error }

class _DialogConfig {
  final Color color;
  final IconData icon;
  const _DialogConfig(this.color, this.icon);
}

class AppDialog {
  AppDialog._();

  static const _configs = {
    DialogType.info: _DialogConfig(AppTheme.primaryColor, Icons.info_outline),
    DialogType.success: _DialogConfig(AppTheme.successColor, Icons.check_circle),
    DialogType.warning: _DialogConfig(Colors.orange, Icons.warning_amber_rounded),
    DialogType.error: _DialogConfig(Colors.red, Icons.error),
  };

  static Future<bool?> confirm(
    BuildContext context, {
    required String title,
    required String message,
    String confirmLabel = '确定',
    String cancelLabel = '取消',
    bool isDestructive = false,
  }) {
    return showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title),
        content: Text(message),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(cancelLabel)),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: isDestructive ? Colors.red : AppTheme.primaryColor,
            ),
            child: Text(confirmLabel),
          ),
        ],
      ),
    );
  }

  static Future<String?> prompt(
    BuildContext context, {
    required String title,
    String? hintText,
    String confirmLabel = '确定',
    String cancelLabel = '取消',
    String? validatorMessage,
    ValueChanged<String>? onSubmitted,
  }) {
    final controller = TextEditingController();
    final isEnabled = ValueNotifier<bool>(validatorMessage == null);
    return showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title),
        content: TextField(
          controller: controller,
          autofocus: true,
          decoration: InputDecoration(hintText: hintText),
          onChanged: (v) => isEnabled.value = validatorMessage == null || v.isNotEmpty,
          onSubmitted: (v) {
            if (validatorMessage == null || v.isNotEmpty) {
              Navigator.pop(ctx, v);
            }
          },
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: Text(cancelLabel)),
          ValueListenableBuilder<bool>(
            valueListenable: isEnabled,
            builder: (_, enabled, __) => ElevatedButton(
              onPressed: enabled ? () => Navigator.pop(ctx, controller.text) : null,
              child: Text(confirmLabel),
            ),
          ),
        ],
      ),
    );
  }

  static Future<void> alert(
    BuildContext context, {
    required String title,
    required String message,
    DialogType type = DialogType.info,
    String buttonLabel = '确定',
  }) {
    final config = _configs[type]!;
    return showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        icon: Icon(config.icon, color: config.color, size: 36),
        title: Text(title),
        content: Text(message),
        actions: [
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx),
            style: ElevatedButton.styleFrom(backgroundColor: config.color),
            child: Text(buttonLabel, style: const TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }

  /// Bottom sheet with a list of options.
  static Future<int?> options(
    BuildContext context, {
    required String title,
    required List<String> items,
    List<IconData>? icons,
  }) {
    return showModalBottomSheet<int>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
              child: Text(title, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
            ),
            const Divider(),
            ...List.generate(items.length, (i) {
              return ListTile(
                leading: icons != null && i < icons.length ? Icon(icons[i]) : null,
                title: Text(items[i]),
                onTap: () => Navigator.pop(ctx, i),
              );
            }),
          ],
        ),
      ),
    );
  }
}