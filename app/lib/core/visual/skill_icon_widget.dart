import 'package:flutter/material.dart';
import 'animation_utils.dart';
import 'icon_painters.dart';

/// Animated skill icon (功法图标).
///
/// Drives a [SkillIconPainter] through a perpetual rotation / pulse cycle.
/// Renders into the existing card layout with `size: 48` for "我的功法"
/// and `size: 40` for the shop list. When [enabled] is false the widget
/// falls back to a static frame at progress=0 (also honoring reduced motion).
class SkillIconWidget extends StatefulWidget {
  const SkillIconWidget({
    super.key,
    required this.category,
    this.level = 1,
    this.size = 48,
    this.enabled = true,
    this.reducedMotionOverride,
  });

  /// One of `attack`, `defense`, `support`, `speed`. Unknown values render as
  /// `attack`.
  final String category;

  /// Cultivation level 1..10 — affects ring count and detail.
  final int level;

  /// Edge length in logical pixels. Painter assumes a square.
  final double size;

  /// Master switch for animation. When false the widget paints a single
  /// static frame.
  final bool enabled;

  /// Optional in-app override for reduce-motion.
  final bool? reducedMotionOverride;

  @override
  State<SkillIconWidget> createState() => _SkillIconWidgetState();
}

class _SkillIconWidgetState extends State<SkillIconWidget>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    final duration = AnimationUtils.safeDuration(
      context,
      const Duration(seconds: 6),
      userOverride: widget.reducedMotionOverride,
    );
    _controller = AnimationPool.register(
      this,
      AnimationController(vsync: this, duration: duration),
    );
    if (widget.enabled && !AnimationUtils.reducedMotion(
      context,
      userOverride: widget.reducedMotionOverride,
    )) {
      _controller.repeat();
    }
  }

  @override
  void didUpdateWidget(SkillIconWidget old) {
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
    final palette = skillPalette(widget.category);
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: AnimatedBuilder(
        animation: _controller,
        builder: (context, _) {
          final painter = SkillIconPainter(
            primaryColor: palette.primary,
            secondaryColor: palette.secondary,
            progress: _controller.value,
            level: widget.level.clamp(1, 10),
            brightness: Theme.of(context).brightness,
            category: widget.category,
          );
          return RepaintBoundary(
            child: CustomPaint(
              painter: PainterAdapter(painter),
              size: Size.square(widget.size),
            ),
          );
        },
      ),
    );
  }
}
