import 'package:flutter/material.dart';

/// A compact retry widget for inline use (e.g. in slivers or lists).
class RetryView extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;
  final double height;

  const RetryView({
    super.key,
    this.message = '加载失败',
    required this.onRetry,
    this.height = 200,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: height,
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.cloud_off, size: 40, color: Colors.grey[400]),
            const SizedBox(height: 8),
            Text(message, style: TextStyle(color: Colors.grey[600])),
            const SizedBox(height: 12),
            TextButton.icon(
              onPressed: onRetry,
              icon: const Icon(Icons.refresh, size: 18),
              label: const Text('重试'),
            ),
          ],
        ),
      ),
    );
  }
}