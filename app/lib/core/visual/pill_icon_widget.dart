import 'package:flutter/material.dart';
import 'animation_utils.dart';
import 'icon_painters.dart';

/// Animated pill icon (灵丹图标).
///
/// Used by `pill_page.dart` and the use-success overlay. Pulses its outer
/// glow on a 3-second cycle; the inner pattern rotates on a separate
/// controller for layered motion.
class PillIconWidget extends StatefulWidget {
  const PillIconWidget({
    super.key,
    required this.effectType,
    this.level = 1,
    this.size = 60,
    this.enabled = true,
    this.reducedMotionOverride,
  });

  /// One of `qi_double`, `exercise_bonus`, `sleep_bonus`, `breakthrough_ease`,
  /// `tribulation_reduce`. Unknown values render the default spiral.
  final String effectType;

  final int level;

  final double size;

  final bool enabled;

  final bool? reducedMotionOverride;

  @override
  State<PillIconWidget> createState() => _PillIconWidgetState();
}

class _PillIconWidgetState extends State<PillIconWidget>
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
          const Duration(seconds: 3),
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
  void didUpdateWidget(PillIconWidget old) {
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
    final palette = pillPalette(widget.effectType);
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: RepaintBoundary(
        child: AnimatedBuilder(
          animation: _controller,
          builder: (context, _) {
            final painter = PillIconPainter(
              primaryColor: palette.primary,
              secondaryColor: palette.secondary,
              progress: _controller.value,
              level: widget.level.clamp(1, 10),
              brightness: Theme.of(context).brightness,
              effectType: widget.effectType,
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
