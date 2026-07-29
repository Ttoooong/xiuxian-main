import 'package:flutter/material.dart';
import 'animation_utils.dart';
import 'icon_painters.dart';

/// Animated item icon (物品图标).
///
/// Drives an [ItemIconPainter] through a perpetual subtle rotation; the
/// painter itself renders an `artifact` (法器), `herb` (灵草), or `pet` (灵宠)
/// per [itemType]. For `pet`, [stage] (0..2) selects the egg / young / adult
/// shape. For `artifact`, [subType] selects among `sword` / `seal` / `mirror`
/// / `ring`.
class ItemIconWidget extends StatefulWidget {
  const ItemIconWidget({
    super.key,
    required this.itemType,
    this.subType = '',
    this.stage = 0,
    this.level = 1,
    this.size = 60,
    this.enabled = true,
    this.reducedMotionOverride,
  });

  /// `artifact` | `herb` | `pet`. Unknown values fall back to `herb`.
  final String itemType;

  /// Only used when [itemType] == `artifact`. One of
  /// `sword` / `seal` / `mirror` / `ring`.
  final String subType;

  /// Only used when [itemType] == `pet`. 0 = egg, 1 = young, 2 = adult.
  final int stage;

  final int level;
  final double size;
  final bool enabled;
  final bool? reducedMotionOverride;

  @override
  State<ItemIconWidget> createState() => _ItemIconWidgetState();
}

class _ItemIconWidgetState extends State<ItemIconWidget>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationPool.register(
      this,
      AnimationController(
        vsync: this,
        duration: AnimationUtils.safeDuration(
          context,
          const Duration(seconds: 5),
          userOverride: widget.reducedMotionOverride,
        ),
      ),
    );
    if (widget.enabled && !AnimationUtils.reducedMotion(
      context,
      userOverride: widget.reducedMotionOverride,
    )) {
      _controller.repeat();
    }
  }

  @override
  void didUpdateWidget(ItemIconWidget old) {
    super.didUpdateWidget(old);
    if (old.enabled != widget.enabled) {
      if (widget.enabled) {
        _controller.repeat();
      } else {
        _controller.stop();
      }
    }
  }

  @override
  void dispose() {
    AnimationPool.disposeAll(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final palette = itemPalette(widget.itemType, widget.subType);
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: RepaintBoundary(
        child: AnimatedBuilder(
          animation: _controller,
          builder: (context, _) {
            final painter = ItemIconPainter(
              primaryColor: palette.primary,
              secondaryColor: palette.secondary,
              progress: _controller.value,
              level: widget.level.clamp(1, 10),
              brightness: Theme.of(context).brightness,
              itemType: widget.itemType,
              subType: widget.subType,
              stage: widget.stage.clamp(0, 2),
            );
            return CustomPaint(
              painter: PainterAdapter(painter),
              size: Size.square(widget.size),
            );
          },
        ),
      ),
    );
  }
}