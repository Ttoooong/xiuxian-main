import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../theme/app_theme.dart';
import '../animation_utils.dart';
import '../realm_emblem_widget.dart';
import '../primitives/particle_field.dart';
import '../icon_painters.dart';

/// Pushes the realm-breakthrough overlay onto the navigator and returns when
/// the effect has finished playing.
///
/// [fromRealm] / [toRealm] are shown as text under the new emblem.
/// [onComplete] fires after the dissipation phase; safe to use for Bloc
/// refresh + analytics.
Future<void> showBreakthrough(
  BuildContext context, {
  required String fromRealm,
  required String toRealm,
  required int tier,
  VoidCallback? onComplete,
}) {
  return Navigator.of(context, rootNavigator: true).push(
    PageRouteBuilder(
      opaque: false,
      barrierColor: Colors.transparent,
      barrierDismissible: false,
      pageBuilder: (_, __, ___) => _BreakthroughOverlay(
        fromRealm: fromRealm,
        toRealm: toRealm,
        tier: tier,
        onComplete: onComplete,
      ),
      transitionDuration: const Duration(milliseconds: 300),
    ),
  );
}

class _BreakthroughOverlay extends StatefulWidget {
  const _BreakthroughOverlay({
    required this.fromRealm,
    required this.toRealm,
    required this.tier,
    this.onComplete,
  });

  final String fromRealm;
  final String toRealm;
  final int tier;
  final VoidCallback? onComplete;

  @override
  State<_BreakthroughOverlay> createState() => _BreakthroughOverlayState();
}

class _BreakthroughOverlayState extends State<_BreakthroughOverlay>
    with SingleTickerProviderStateMixin {
  // Total animation budget: 2500ms.
  // Phase 1 (gather):    0   - 1000ms
  // Phase 2 (burst):     1000- 1500ms
  // Phase 3 (settle):    1500- 2500ms
  static const Duration _total = Duration(milliseconds: 2500);

  late final AnimationController _controller;
  bool _completed = false;

  @override
  void initState() {
    super.initState();
    _controller = AnimationPool.register(
      this,
      AnimationController(vsync: this, duration: _total),
    );
    _controller.addStatusListener(_onStatus);
    _controller.forward();
    HapticFeedback.heavyImpact();
  }

  void _onStatus(AnimationStatus s) {
    if (s == AnimationStatus.completed && !_completed) {
      _completed = true;
      widget.onComplete?.call();
      if (mounted) {
        Future.delayed(const Duration(milliseconds: 200), () {
          if (mounted) Navigator.of(context).pop();
        });
      }
    }
  }

  @override
  void dispose() {
    _controller.removeStatusListener(_onStatus);
    AnimationPool.disposeAll(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      child: Scaffold(
        backgroundColor: Colors.transparent,
        body: AnimatedBuilder(
          animation: _controller,
          builder: (context, _) {
            final t = _controller.value; // 0..1
            return Stack(
              fit: StackFit.expand,
              children: [
                _buildScrim(t),
                _buildGatheringCore(t),
                _buildBurstRays(t),
                _buildParticleLayer(t),
                _buildEmblemAndText(t),
              ],
            );
          },
        ),
      ),
    );
  }

  // ---- Phase renderers --------------------------------------------------

  Widget _buildScrim(double t) {
    // Background dimming ramps in fast then lingers.
    final alpha = (t < 0.4)
        ? Curves.easeInCubic.transform(t / 0.4) * 0.7
        : 0.7;
    return Positioned.fill(
      child: ColoredBox(color: Colors.black.withValues(alpha: alpha)),
    );
  }

  Widget _buildGatheringCore(double t) {
    final gatherT = (t / 0.4).clamp(0.0, 1.0);
    final eased = Curves.easeInCubic.transform(gatherT);
    final radius = 30 + eased * 90;

    // Energy vortex — thin spiral arms shrinking inward.
    return Positioned.fill(
      child: IgnorePointer(
        child: CustomPaint(
          painter: _VortexPainter(
            progress: t,
            radius: radius,
            color: AppTheme.realmColor,
          ),
        ),
      ),
    );
  }

  Widget _buildBurstRays(double t) {
    // Active during phase 2 (0.4 .. 0.6 normalized).
    if (t < 0.4 || t > 0.65) return const SizedBox.shrink();
    final burstT = ((t - 0.4) / 0.25).clamp(0.0, 1.0);
    final intensity = math.sin(burstT * math.pi);
    return Positioned.fill(
      child: IgnorePointer(
        child: CustomPaint(
          painter: _RayBurstPainter(
            progress: burstT,
            intensity: intensity,
          ),
        ),
      ),
    );
  }

  Widget _buildParticleLayer(double t) {
    final showBurst = t >= 0.4 && t <= 0.8;
    if (!showBurst) return const SizedBox.shrink();
    return Positioned.fill(
      child: IgnorePointer(
        child: ParticleField(
          key: const ValueKey('breakthrough_particles'),
          count: 120,
          mode: ParticleMode.burst,
          color: AppTheme.trueQiColor,
          shape: ParticleShape.sparkle,
          sizeRange: const Size(3, 8),
          lifetime: const Duration(milliseconds: 1200),
        ),
      ),
    );
  }

  Widget _buildEmblemAndText(double t) {
    final emblemT = ((t - 0.55) / 0.25).clamp(0.0, 1.0);
    final scale = 0.4 + Curves.easeOutBack.transform(emblemT) * 0.6;
    final opacity = emblemT.clamp(0.0, 1.0);

    return Positioned.fill(
      child: IgnorePointer(
        child: Center(
          child: Opacity(
            opacity: opacity,
            child: Transform.scale(
              scale: scale,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  RealmEmblemWidget(tier: widget.tier, size: 140),
                  const SizedBox(height: 24),
                  Text(
                    '${widget.fromRealm} → ${widget.toRealm}',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 20,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 2,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    '境界突破',
                    style: TextStyle(
                      color: AppTheme.trueQiColor.withValues(alpha: 0.9),
                      fontSize: 14,
                      letterSpacing: 6,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Vortex + Ray painters (private to this overlay).
// ---------------------------------------------------------------------------

class _VortexPainter extends CustomPainter {
  _VortexPainter({
    required this.progress,
    required this.radius,
    required this.color,
  });

  final double progress;
  final double radius;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    const arms = 6;
    for (var i = 0; i < arms; i++) {
      final baseAngle = i * 2 * math.pi / arms + progress * 4 * math.pi;
      final path = Path();
      for (var s = 0; s <= 40; s++) {
        final t = s / 40;
        final r = radius * (1 - t);
        final theta = baseAngle + t * 4 * math.pi;
        final x = c.dx + r * math.cos(theta);
        final y = c.dy + r * math.sin(theta);
        if (s == 0) {
          path.moveTo(x, y);
        } else {
          path.lineTo(x, y);
        }
      }
      paint
        ..color = color.withValues(alpha: 0.55 * (1 - progress * 0.5))
        ..strokeWidth = 1.4 + 1.2 * (1 - progress);
      canvas.drawPath(path, paint);
    }

    // Bright core that pulses.
    final pulse = (math.sin(progress * 2 * math.pi) + 1) / 2;
    final corePaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.4 + pulse * 0.4)
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 14);
    canvas.drawCircle(c, radius * 0.5, corePaint);
  }

  @override
  bool shouldRepaint(covariant _VortexPainter old) =>
      old.progress != progress || old.radius != radius;
}

class _RayBurstPainter extends CustomPainter {
  _RayBurstPainter({required this.progress, required this.intensity});
  final double progress;
  final double intensity;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final maxRadius = math.max(size.width, size.height) * 0.7;
    final radius = maxRadius * Curves.easeOutCubic.transform(progress);

    const rays = 8;
    final paint = Paint()
      ..color = AppTheme.trueQiColor.withValues(alpha: 0.75 * intensity)
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4);

    for (var i = 0; i < rays; i++) {
      final theta = i * 2 * math.pi / rays;
      canvas.drawLine(
        Offset(c.dx + 30 * math.cos(theta), c.dy + 30 * math.sin(theta)),
        Offset(
          c.dx + radius * math.cos(theta),
          c.dy + radius * math.sin(theta),
        ),
        paint,
      );
    }

    // Central flash
    final flash = Paint()
      ..color = Colors.white.withValues(alpha: 0.9 * intensity)
      ..maskFilter = MaskFilter.blur(BlurStyle.normal, 30 + 40 * intensity);
    canvas.drawCircle(c, 60 + 40 * intensity, flash);
  }

  @override
  bool shouldRepaint(covariant _RayBurstPainter old) =>
      old.progress != progress || old.intensity != intensity;
}
