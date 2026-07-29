import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../animation_utils.dart';

/// 双环反向旋转的符文圈（双圈绕中心 + 每 30° 一个符文点）。
///
/// 视觉用途：技能释放 / 突破 / 任务完成等"被强调"时刻的背景环；也可用作
/// loading / focus 的装饰层。可在中心放任意 [child]（图标 / 数字 / 文本）。
///
/// 性能预算：单一 [AnimationController] + 单一 [CustomPainter]，每帧绘制
/// ≤ 2 × [glyphCount] 个 Path；glyphCount 默认 12，单帧 < 30 个 Path 调用，
/// 满足"中端机 60fps / 单次特效 CPU < 8%"。
class RuneCircle extends StatefulWidget {
  const RuneCircle({
    super.key,
    this.size = 160,
    this.primaryColor = const Color(0xFF7C4DFF),
    this.glyphCount = 12,
    this.outerPeriod = const Duration(seconds: 4),
    this.innerPeriod = const Duration(seconds: 3),
    this.glyphShape = RuneGlyph.triangle,
    this.child,
    this.enabled = true,
    this.reducedMotionOverride,
  });

  /// 外接矩形边长（painter 假设正方形）。
  final double size;

  /// 主色，影响环、符文、内部渐变。
  final Color primaryColor;

  /// 每圈上的符文数量（推荐 6..16；过多会影响帧率）。
  final int glyphCount;

  /// 外环旋转周期。
  final Duration outerPeriod;

  /// 内环旋转周期。建议与 outerPeriod 互质，避免视觉同步。
  final Duration innerPeriod;

  /// 符文形状。
  final RuneGlyph glyphShape;

  /// 居中的可选内容。
  final Widget? child;

  /// 总开关：false 时停止动画。
  final bool enabled;

  /// 减少动效覆盖。
  final bool? reducedMotionOverride;

  @override
  State<RuneCircle> createState() => _RuneCircleState();
}

class _RuneCircleState extends State<RuneCircle>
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
          widget.outerPeriod,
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
  void didUpdateWidget(RuneCircle old) {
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
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: RepaintBoundary(
        child: Stack(
          alignment: Alignment.center,
          children: [
            AnimatedBuilder(
              animation: _ctrl,
              builder: (context, _) {
                final outerAngle = _ctrl.value * 2 * math.pi;
                final innerT = widget.outerPeriod.inMicroseconds == 0
                    ? 0.0
                    : (widget.innerPeriod.inMicroseconds /
                            widget.outerPeriod.inMicroseconds) %
                        1.0;
                final innerAngle = -_ctrl.value * 2 * math.pi * (1 / innerT);
                return CustomPaint(
                  painter: _RuneCirclePainter(
                    primaryColor: widget.primaryColor,
                    glyphCount: widget.glyphCount,
                    outerAngle: outerAngle,
                    innerAngle: innerAngle,
                    glyph: widget.glyphShape,
                    brightness: brightness,
                  ),
                  size: Size.square(widget.size),
                );
              },
            ),
            if (widget.child != null) widget.child!,
          ],
        ),
      ),
    );
  }
}

enum RuneGlyph { triangle, diamond, dot }

class _RuneCirclePainter extends CustomPainter {
  _RuneCirclePainter({
    required this.primaryColor,
    required this.glyphCount,
    required this.outerAngle,
    required this.innerAngle,
    required this.glyph,
    required this.brightness,
  });

  final Color primaryColor;
  final int glyphCount;
  final double outerAngle;
  final double innerAngle;
  final RuneGlyph glyph;
  final Brightness brightness;

  Color _lift(Color c) {
    if (brightness == Brightness.light) return c;
    final hsl = HSLColor.fromColor(c);
    return hsl.withLightness((hsl.lightness + 0.12).clamp(0.0, 1.0)).toColor();
  }

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final r = math.min(size.width, size.height) / 2;
    final paint = _lift(primaryColor);

    // Soft halo
    canvas.drawCircle(
      c,
      r * 0.92,
      Paint()
        ..color = paint.withValues(alpha: 0.15)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.15),
    );

    // Outer ring (CW)
    _drawRing(
      canvas,
      c,
      r * 0.85,
      outerAngle,
      paint.withValues(alpha: 0.55),
      stroke: r * 0.02,
    );
    _drawGlyphs(canvas, c, r * 0.85, outerAngle, glyphCount, paint);

    // Inner ring (CCW)
    _drawRing(
      canvas,
      c,
      r * 0.55,
      innerAngle,
      paint.withValues(alpha: 0.75),
      stroke: r * 0.025,
    );
    _drawGlyphs(
      canvas,
      c,
      r * 0.55,
      innerAngle,
      (glyphCount / 2).floor().clamp(1, glyphCount),
      paint,
    );

    // Center pip
    canvas.drawCircle(c, r * 0.04, Paint()..color = paint);
    canvas.drawCircle(
      c,
      r * 0.02,
      Paint()..color = Colors.white.withValues(alpha: 0.85),
    );
  }

  void _drawRing(
    Canvas canvas,
    Offset c,
    double radius,
    double angle,
    Color color, {
    required double stroke,
  }) {
    canvas.drawCircle(
      c,
      radius,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke,
    );
  }

  void _drawGlyphs(
    Canvas canvas,
    Offset c,
    double radius,
    double angle,
    int count,
    Color color,
  ) {
    final p = Paint()..color = color;
    for (var i = 0; i < count; i++) {
      final theta = angle + i * 2 * math.pi / count;
      final pos = Offset(c.dx + radius * math.cos(theta), c.dy + radius * math.sin(theta));
      _drawGlyph(canvas, pos, radius * 0.05, p);
    }
  }

  void _drawGlyph(Canvas canvas, Offset pos, double s, Paint p) {
    Path path;
    switch (glyph) {
      case RuneGlyph.triangle:
        path = Path()
          ..moveTo(pos.dx, pos.dy - s)
          ..lineTo(pos.dx + s, pos.dy + s)
          ..lineTo(pos.dx - s, pos.dy + s)
          ..close();
        break;
      case RuneGlyph.diamond:
        path = Path()
          ..moveTo(pos.dx, pos.dy - s)
          ..lineTo(pos.dx + s, pos.dy)
          ..lineTo(pos.dx, pos.dy + s)
          ..lineTo(pos.dx - s, pos.dy)
          ..close();
        break;
      case RuneGlyph.dot:
        canvas.drawCircle(pos, s * 0.7, p);
        return;
    }
    canvas.drawPath(path, p);
  }

  @override
  bool shouldRepaint(covariant _RuneCirclePainter old) =>
      old.outerAngle != outerAngle ||
      old.innerAngle != innerAngle ||
      old.primaryColor != primaryColor ||
      old.glyphCount != glyphCount ||
      old.glyph != glyph ||
      old.brightness != brightness;
}