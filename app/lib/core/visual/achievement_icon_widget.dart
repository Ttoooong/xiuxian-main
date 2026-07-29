import 'package:flutter/material.dart';
import 'animation_utils.dart';
import 'icon_painters.dart';

/// Animated achievement icon (成就图标).
///
/// Drives an [AchievementIconPainter] through a perpetual slow rotation.
/// Renders a round medal with a progress arc; the arc fills as
/// [progress] grows from 0 to 1, and the medal switches to the "unlocked"
/// palette once [unlocked] flips to true.
class AchievementIconWidget extends StatefulWidget {
  const AchievementIconWidget({
    super.key,
    this.category = 'star',
    this.unlocked = false,
    this.progress = 0.0,
    this.size = 56,
    this.enabled = true,
    this.reducedMotionOverride,
  });

  /// `star` | `flame` | `trophy` | `mountain`. Drives the central glyph.
  final String category;

  /// True once the achievement has been claimed. Unlocks the palette and
  /// fills the progress ring.
  final bool unlocked;

  /// Progress in `[0, 1]`. Ignored when [unlocked] is true (full ring).
  final double progress;

  final double size;
  final bool enabled;
  final bool? reducedMotionOverride;

  @override
  State<AchievementIconWidget> createState() => _AchievementIconWidgetState();
}

class _AchievementIconWidgetState extends State<AchievementIconWidget>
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
          const Duration(seconds: 10),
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
  void didUpdateWidget(AchievementIconWidget old) {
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
    final palette = achievementPalette(widget.category);
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: RepaintBoundary(
        child: AnimatedBuilder(
          animation: _controller,
          builder: (context, _) {
            final painter = AchievementIconPainter(
              primaryColor: palette.primary,
              secondaryColor: palette.secondary,
              progress: _controller.value,
              level: 1,
              brightness: Theme.of(context).brightness,
              unlocked: widget.unlocked,
              achievementProgress: widget.progress.clamp(0.0, 1.0),
              iconShape: widget.category,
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