import 'package:flutter/material.dart';
import 'animation_utils.dart';
import 'icon_painters.dart';

/// 8-tier realm emblem (境界 emblem).
///
/// Tier maps to the existing realms: 1 练气 ... 8 大乘. The painter grows
/// ring count and adds spokes starting at tier 6.
class RealmEmblemWidget extends StatefulWidget {
  const RealmEmblemWidget({
    super.key,
    required this.tier,
    this.size = 64,
    this.enabled = true,
    this.reducedMotionOverride,
  });

  final int tier;
  final double size;
  final bool enabled;
  final bool? reducedMotionOverride;

  @override
  State<RealmEmblemWidget> createState() => _RealmEmblemWidgetState();
}

class _RealmEmblemWidgetState extends State<RealmEmblemWidget>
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
          const Duration(seconds: 8),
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
  void dispose() {
    AnimationPool.disposeAll(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: RepaintBoundary(
        child: AnimatedBuilder(
          animation: _controller,
          builder: (context, _) {
            final painter = RealmEmblemPainter(
              primaryColor: AppTheme.realmColor,
              secondaryColor: AppTheme.trueQiColor,
              progress: _controller.value,
              level: widget.tier.clamp(1, 10),
              brightness: Theme.of(context).brightness,
              tier: widget.tier.clamp(1, 8),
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
