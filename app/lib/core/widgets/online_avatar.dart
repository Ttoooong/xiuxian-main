import 'package:flutter/material.dart';
import '../../l10n/translations.dart';

/// 在子组件（通常是 CircleAvatar）右下角叠加一个在线状态点。
///
/// 当 [online] 为 true 时显示绿色点（在线），否则不显示。
/// 点的大小根据 [size] 自动调节（默认 12dp）。
/// 当 [tooltip] 为 true 时，悬停/长按会显示'在线'或'离线'提示。
class OnlineAvatar extends StatelessWidget {
  final Widget child;
  final bool online;
  final double size;
  final double dotSize;
  final bool tooltip;

  const OnlineAvatar({
    super.key,
    required this.child,
    required this.online,
    this.size = 40,
    this.dotSize = 12,
    this.tooltip = true,
  });

  @override
  Widget build(BuildContext context) {
    final dot = Positioned(
      right: 0,
      bottom: 0,
      child: Container(
        width: dotSize,
        height: dotSize,
        decoration: BoxDecoration(
          color: online ? const Color(0xFF4CAF50) : Colors.grey,
          shape: BoxShape.circle,
          border: Border.all(color: Theme.of(context).colorScheme.surface, width: 2),
        ),
      ),
    );

    final avatar = SizedBox(
      width: size,
      height: size,
      child: Stack(
        clipBehavior: Clip.none,
        children: [child, if (online) dot],
      ),
    );

    if (!tooltip) return avatar;
    return Tooltip(
      message: online ? t('presence.online') : t('presence.offline'),
      child: avatar,
    );
  }
}
