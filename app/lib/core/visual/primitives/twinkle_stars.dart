import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../animation_utils.dart';

/// 背景星点脉动 —— N 个随机分布的小亮点，各自缓慢呼吸。
///
/// 视觉用途：登录 / 空状态 / loading 屏背景、突破特效的星空底纹、成就页头图。
///
/// 设计要点：
/// * 占满父容器尺寸（用 [LayoutBuilder] 取约束）。
/// * 星点位置由 [seed] + 索引派生的 LCG 生成，**保证 rebuild 时位置不漂移**。
/// * 每颗星独立的 phase / 频率，让整体有"自然星空"的不齐感。
/// * 颜色在 dark mode 下自动提亮，避免被吞。
/// * 接受 [count] / [density]（两者择一；density = 每 10000 逻辑像素的星数）。
class TwinkleStars extends StatefulWidget {
  const TwinkleStars({
    super.key,
    this.count,
    this.density = 1.4,
    this.minRadius = 0.6,
    this.maxRadius = 2.4,
    this.color,
    this.period = const Duration(seconds: 4),
    this.seed = 1337,
    this.enabled = true,
    this.reducedMotionOverride,
  });

  /// 固定星数；与 [density] 二选一。优先使用 [count]。
  final int? count;

  /// 每 10000 逻辑像素（100×100）的星数。默认值 1.4 在 360×640 屏上 ≈ 32 颗。
  final double density;

  final double minRadius;
  final double maxRadius;

  /// 星点颜色。默认主题色；dark mode 会自动提亮。
  final Color? color;

  /// 一颗星完成 1 个呼吸周期的时长（多颗星相位错开）。
  final Duration period;

  /// 随机种子。同一 [seed] 下星点位置完全确定。
  final int seed;

  final bool enabled;
  final bool? reducedMotionOverride;

  @override
  State<TwinkleStars> createState() => _TwinkleStarsState();
}

class _TwinkleStarsState extends State<TwinkleStars>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationPool.register(
      this,
      AnimationController(
        vsync: this,
        duration: AnimationUtils.safeDuration(
          context,
          widget.period,
          userOverride: widget.reducedMotionOverride,
        ),
      ),
    );
    if (widget.enabled &&
        !AnimationUtils.reducedMotion(
          context,
          userOverride: widget.reducedMotionOverride,
        )) {
      _ctrl.repeat();
    }
  }

  @override
  void didUpdateWidget(TwinkleStars old) {
    super.didUpdateWidget(old);
    if (old.enabled != widget.enabled) {
      if (widget.enabled) {
        _ctrl.repeat();
      } else {
        _ctrl.stop();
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
    final brightness = Theme.of(context).brightness;
    final baseColor = widget.color ?? Theme.of(context).colorScheme.primary;

    return RepaintBoundary(
      child: LayoutBuilder(
        builder: (context, constraints) {
          final w = constraints.maxWidth;
          final h = constraints.maxHeight;
          if (w.isInfinite || h.isInfinite || w <= 0 || h <= 0) {
            return const SizedBox.shrink();
          }
          final area = w * h;
          final count = widget.count ??
              math.max(8, (area / 10000 * widget.density).round());

          return AnimatedBuilder(
            animation: _ctrl,
            builder: (context, _) {
              return CustomPaint(
                painter: _TwinklePainter(
                  t: _ctrl.value,
                  count: count,
                  seed: widget.seed,
                  minRadius: widget.minRadius,
                  maxRadius: widget.maxRadius,
                  color: baseColor,
                  brightness: brightness,
                ),
                size: Size(w, h),
              );
            },
          );
        },
      ),
    );
  }
}

/// 简易确定性 LCG，让每颗星的位置完全由 (seed, index) 决定。
class _LCG {
  _LCG(int seed) : _s = seed | 1;
  int _s;
  int next() {
    _s = (_s * 1103515245 + 12345) & 0x7fffffff;
    return _s;
  }
  double unit() => (next() % 10000) / 10000.0;
}

class _TwinklePainter extends CustomPainter {
  _TwinklePainter({
    required this.t,
    required this.count,
    required this.seed,
    required this.minRadius,
    required this.maxRadius,
    required this.color,
    required this.brightness,
  });

  final double t;
  final int count;
  final int seed;
  final double minRadius;
  final double maxRadius;
  final Color color;
  final Brightness brightness;

  Color _lift(Color c) {
    if (brightness == Brightness.light) return c;
    final hsl = HSLColor.fromColor(c);
    return hsl
        .withLightness((hsl.lightness + 0.25).clamp(0.0, 1.0))
        .withSaturation((hsl.saturation * 0.8).clamp(0.0, 1.0))
        .toColor();
  }

  @override
  void paint(Canvas canvas, Size size) {
    final rng = _LCG(seed);
    final paint = Paint()..color = _lift(color);
    for (var i = 0; i < count; i++) {
      final x = rng.unit() * size.width;
      final y = rng.unit() * size.height;
      final phase = rng.unit();
      final freq = 0.7 + rng.unit() * 0.8;
      final sizeFactor = minRadius + rng.unit() * (maxRadius - minRadius);
      final pulse =
          0.18 + 0.82 * (math.sin((t * freq + phase) * 2 * math.pi) * 0.5 + 0.5);
      paint.color = _lift(color).withValues(alpha: pulse);
      canvas.drawCircle(Offset(x, y), sizeFactor, paint);

      // 亮度高峰时叠一个柔光十字，让"亮星"更显眼
      if (pulse > 0.85) {
        final glowAlpha = (pulse - 0.85) * 4;
        final glow = Paint()
          ..color = _lift(color).withValues(alpha: 0.5 * glowAlpha)
          ..strokeWidth = 0.6
          ..strokeCap = StrokeCap.round;
        final r = sizeFactor * 4;
        canvas.drawLine(Offset(x - r, y), Offset(x + r, y), glow);
        canvas.drawLine(Offset(x, y - r), Offset(x, y + r), glow);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _TwinklePainter old) =>
      old.t != t ||
      old.count != count ||
      old.seed != seed ||
      old.minRadius != minRadius ||
      old.maxRadius != maxRadius ||
      old.color != color ||
      old.brightness != brightness;
}