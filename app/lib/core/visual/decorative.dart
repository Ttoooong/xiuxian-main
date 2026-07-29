// 修真养生录 — 程序化装饰性 widget 集合（Plan 4 extension）。
//
// 9 个新 widget，覆盖修真养生录常见 UI 场景：
//
//   * AvatarFrame         — 带旋转符文环的 avatar 边框
//   * CultivationProgressBar — 分段 + 发光的进度条（功法/成就/任务）
//   * QiBar               — 弧形真气条（境界页用）
//   * EmptyState          — 程序化插画 + 文案（"暂无数据"）
//   * CoinStack           — 3D 透视铜钱堆（商店/奖励页）
//   * NotificationBadge   — 数字徽章 + 脉冲动画
//   * CalligraphicDivider — 毛笔风分段线
//   * SealStamp           — 旋转的印章（签到/确认）
//   * StatChip            — 带图标的数字 chip（步数/铜钱/真气）
//
// 所有 widget 都尊重 reduce-motion 与 AnimationPool lifecycle。
import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import 'animation_utils.dart';
import 'icon_painters.dart';

// ---------------------------------------------------------------------------
// 1. AvatarFrame — 带旋转符文环的 avatar 边框
// ---------------------------------------------------------------------------

/// Wraps a child (usually a `CircleAvatar`) with an animated procedural
/// frame. Two rings counter-rotate; one is filled with [RealmEmblemPainter]-style
/// glyphs (small diamonds at 12 positions).
///
/// Common usage:
/// ```dart
/// AvatarFrame(
///   size: 96,
///   child: CircleAvatar(radius: 40, child: Text('我')),
/// )
/// ```
class AvatarFrame extends StatefulWidget {
  const AvatarFrame({
    super.key,
    required this.child,
    this.size = 96,
    this.primaryColor = AppTheme.realmColor,
    this.reducedMotionOverride,
  });

  final Widget child;
  final double size;
  final Color primaryColor;
  final bool? reducedMotionOverride;

  @override
  State<AvatarFrame> createState() => _AvatarFrameState();
}

class _AvatarFrameState extends State<AvatarFrame>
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
          const Duration(seconds: 6),
          userOverride: widget.reducedMotionOverride,
        ),
      ),
    );
    if (!AnimationUtils.reducedMotion(
      context,
      userOverride: widget.reducedMotionOverride,
    )) {
      _ctrl.repeat();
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
      child: Stack(
        alignment: Alignment.center,
        children: <Widget>[
          // Outer rotating ring.
          RepaintBoundary(
            child: AnimatedBuilder(
              animation: _ctrl,
              builder: (_, __) => CustomPaint(
                size: Size.square(widget.size),
                painter: _AvatarRingPainter(
                  progress: _ctrl.value,
                  primaryColor: widget.primaryColor,
                  brightness: Theme.of(context).brightness,
                ),
              ),
            ),
          ),
          // Inner child.
          Padding(
            padding: EdgeInsets.all(widget.size * 0.12),
            child: widget.child,
          ),
        ],
      ),
    );
  }
}

class _AvatarRingPainter extends CustomPainter {
  _AvatarRingPainter({
    required this.progress,
    required this.primaryColor,
    required this.brightness,
  });
  final double progress;
  final Color primaryColor;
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
    final p = _lift(primaryColor);

    // Outer thick ring.
    canvas.drawCircle(
      c,
      r * 0.92,
      Paint()
        ..color = p.withValues(alpha: 0.9)
        ..style = PaintingStyle.stroke
        ..strokeWidth = r * 0.04,
    );

    // Inner counter-rotating ring with 12 diamond glyphs.
    final angle = progress * 2 * math.pi;
    final innerR = r * 0.78;
    canvas.drawCircle(
      c,
      innerR,
      Paint()
        ..color = p.withValues(alpha: 0.6)
        ..style = PaintingStyle.stroke
        ..strokeWidth = r * 0.02,
    );
    final glyph = Paint()..color = p;
    for (var i = 0; i < 12; i++) {
      final theta = angle + i * 2 * math.pi / 12;
      final pos = Offset(c.dx + innerR * math.cos(theta),
          c.dy + innerR * math.sin(theta));
      final path = Path()
        ..moveTo(pos.dx, pos.dy - r * 0.04)
        ..lineTo(pos.dx + r * 0.04, pos.dy)
        ..lineTo(pos.dx, pos.dy + r * 0.04)
        ..lineTo(pos.dx - r * 0.04, pos.dy)
        ..close();
      canvas.drawPath(path, glyph);
    }
  }

  @override
  bool shouldRepaint(covariant _AvatarRingPainter old) =>
      old.progress != progress ||
      old.primaryColor != primaryColor ||
      old.brightness != brightness;
}

// ---------------------------------------------------------------------------
// 2. CultivationProgressBar — 分段 + 发光的进度条
// ---------------------------------------------------------------------------

/// Horizontal progress bar with two visual modes:
///
///   * [CultivationProgressBarStyle.solid] — single solid fill with glow.
///   * [CultivationProgressBarStyle.segmented] — discrete segments (use for
///     "功法已学 N 层" or "成就进度 N/10").
class CultivationProgressBar extends StatefulWidget {
  const CultivationProgressBar({
    super.key,
    required this.value,
    required this.color,
    this.height = 12,
    this.style = CultivationProgressBarStyle.solid,
    this.segments,
    this.trackColor,
    this.reducedMotionOverride,
  });

  /// Progress in [0..1].
  final double value;

  /// Bar fill color.
  final Color color;

  /// Bar height.
  final double height;

  /// Visual mode.
  final CultivationProgressBarStyle style;

  /// Number of discrete segments when style == segmented.
  final int? segments;

  /// Background track color. Defaults to `Colors.grey.shade200`.
  final Color? trackColor;

  final bool? reducedMotionOverride;

  @override
  State<CultivationProgressBar> createState() => _CultivationProgressBarState();
}

enum CultivationProgressBarStyle { solid, segmented }

class _CultivationProgressBarState extends State<CultivationProgressBar>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  double _lastValue = 0;

  @override
  void initState() {
    super.initState();
    _lastValue = widget.value;
    _ctrl = AnimationPool.register(
      this,
      AnimationController(
        vsync: this,
        duration: AnimationUtils.safeDuration(
          context,
          const Duration(milliseconds: 600),
          userOverride: widget.reducedMotionOverride,
        ),
      ),
    );
    _ctrl.addListener(_tick);
  }

  void _tick() => setState(() {});

  @override
  void didUpdateWidget(CultivationProgressBar old) {
    super.didUpdateWidget(old);
    if (old.value != widget.value) {
      _ctrl
        ..reset()
        ..forward();
      _lastValue = old.value;
    }
  }

  @override
  void dispose() {
    _ctrl.removeListener(_tick);
    AnimationPool.disposeAll(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduce = AnimationUtils.reducedMotion(
      context,
      userOverride: widget.reducedMotionOverride,
    );
    final t = reduce ? 1.0 : _ctrl.value.clamp(0.0, 1.0);
    final eased = Curves.easeOutCubic.transform(t);
    final current = _lastValue + (widget.value - _lastValue) * eased;
    return SizedBox(
      width: double.infinity,
      height: widget.height,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(widget.height / 2),
        child: CustomPaint(
          painter: _ProgressBarPainter(
            value: current.clamp(0.0, 1.0),
            color: widget.color,
            style: widget.style,
            segments: widget.segments ?? 10,
            trackColor: widget.trackColor ?? Colors.grey.shade200,
          ),
        ),
      ),
    );
  }
}

class _ProgressBarPainter extends CustomPainter {
  _ProgressBarPainter({
    required this.value,
    required this.color,
    required this.style,
    required this.segments,
    required this.trackColor,
  });
  final double value;
  final Color color;
  final CultivationProgressBarStyle style;
  final int segments;
  final Color trackColor;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    // Track.
    canvas.drawRRect(
      RRect.fromRectAndRadius(rect, Radius.circular(size.height / 2)),
      Paint()..color = trackColor,
    );

    if (style == CultivationProgressBarStyle.solid) {
      final fillRect = Rect.fromLTWH(0, 0, size.width * value, size.height);
      // Glow.
      canvas.drawRRect(
        RRect.fromRectAndRadius(fillRect, Radius.circular(size.height / 2)),
        Paint()
          ..color = color.withValues(alpha: 0.4)
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, size.height * 0.25),
      );
      // Fill with vertical gradient (lighter at top).
      canvas.drawRRect(
        RRect.fromRectAndRadius(fillRect, Radius.circular(size.height / 2)),
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: <Color>[
              Colors.white.withValues(alpha: 0.5),
              color,
            ],
          ).createShader(fillRect),
      );
    } else {
      // Segmented: split into N segments with small gaps.
      final segCount = math.max(1, segments);
      final gap = size.height * 0.18;
      final segW = (size.width - gap * (segCount - 1)) / segCount;
      final filled = (value * segCount).round();
      for (var i = 0; i < segCount; i++) {
        final left = i * (segW + gap);
        final segRect = Rect.fromLTWH(left, 0, segW, size.height);
        final c = i < filled ? color : trackColor;
        canvas.drawRRect(
          RRect.fromRectAndRadius(segRect, Radius.circular(size.height * 0.3)),
          Paint()..color = c,
        );
      }
    }
  }

  @override
  bool shouldRepaint(covariant _ProgressBarPainter old) =>
      old.value != value ||
      old.color != color ||
      old.style != style ||
      old.segments != segments ||
      old.trackColor != trackColor;
}

// ---------------------------------------------------------------------------
// 3. QiBar — 弧形真气条
// ---------------------------------------------------------------------------

/// Curved energy bar for displaying qi / 真气. Renders as a half-arc with
/// a glowing fill. Use in the realm page's qi indicator or anywhere a
/// "energy level" needs to feel more physical than a flat bar.
class QiBar extends StatelessWidget {
  const QiBar({
    super.key,
    required this.value,
    required this.color,
    this.size = 120,
    this.thickness = 8,
    this.label,
    this.trackColor,
  });

  /// Value in [0..1].
  final double value;
  final Color color;
  final double size;
  final double thickness;

  /// Optional label drawn in the center.
  final String? label;

  final Color? trackColor;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size * 0.7,
      child: CustomPaint(
        painter: _QiBarPainter(
          value: value.clamp(0.0, 1.0),
          color: color,
          thickness: thickness,
          trackColor: trackColor ?? Colors.grey.shade300,
        ),
        child: label == null
            ? null
            : Center(
                child: Padding(
                  padding: EdgeInsets.only(top: size * 0.25),
                  child: Text(
                    label!,
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ),
      ),
    );
  }
}

class _QiBarPainter extends CustomPainter {
  _QiBarPainter({
    required this.value,
    required this.color,
    required this.thickness,
    required this.trackColor,
  });
  final double value;
  final Color color;
  final double thickness;
  final Color trackColor;

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height * 0.95);
    final r = size.width * 0.45;
    final rect = Rect.fromCircle(center: c, radius: r);
    // Track — 180° arc from π to 0 (top half).
    canvas.drawArc(
      rect,
      math.pi,
      math.pi,
      false,
      Paint()
        ..color = trackColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = thickness
        ..strokeCap = StrokeCap.round,
    );
    // Fill — sweep value * π.
    final fillPaint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = thickness
      ..strokeCap = StrokeCap.round
      ..maskFilter = MaskFilter.blur(BlurStyle.normal, thickness * 0.5);
    canvas.drawArc(rect, math.pi, math.pi * value, false, fillPaint);
    // Sharper core.
    final corePaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.7)
      ..style = PaintingStyle.stroke
      ..strokeWidth = thickness * 0.4
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(rect, math.pi, math.pi * value, false, corePaint);
  }

  @override
  bool shouldRepaint(covariant _QiBarPainter old) =>
      old.value != value ||
      old.color != color ||
      old.thickness != thickness ||
      old.trackColor != trackColor;
}

// ---------------------------------------------------------------------------
// 4. EmptyState — 程序化空态插画
// ---------------------------------------------------------------------------

/// Empty-state widget. Renders a procedural illustration (mountain peaks
/// + cloud + sun) plus a title and description. Use wherever you would
/// show "暂无数据".
class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.title,
    this.description,
    this.height = 220,
    this.illustration = EmptyIllustration.mountain,
    this.action,
  });

  final String title;
  final String? description;
  final double height;
  final EmptyIllustration illustration;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          SizedBox(
            height: height * 0.55,
            width: height * 0.8,
            child: CustomPaint(
              painter: _EmptyIllustrationPainter(illustration: illustration),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            title,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
          ),
          if (description != null) ...<Widget>[
            const SizedBox(height: 6),
            Text(
              description!,
              textAlign: TextAlign.center,
              style: TextStyle(color: Colors.grey.shade600, fontSize: 13),
            ),
          ],
          if (action != null) ...<Widget>[
            const SizedBox(height: 16),
            action!,
          ],
        ],
      ),
    );
  }
}

enum EmptyIllustration { mountain, scroll, cauldron }

class _EmptyIllustrationPainter extends CustomPainter {
  _EmptyIllustrationPainter({required this.illustration});
  final EmptyIllustration illustration;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final r = math.min(size.width, size.height) / 2;

    switch (illustration) {
      case EmptyIllustration.mountain:
        _drawMountain(canvas, size, r);
        break;
      case EmptyIllustration.scroll:
        _drawScroll(canvas, size, r);
        break;
      case EmptyIllustration.cauldron:
        _drawCauldron(canvas, size, r);
        break;
    }
  }

  void _drawMountain(Canvas canvas, Size size, double r) {
    final baseY = size.height * 0.85;
    // Sun.
    canvas.drawCircle(
      Offset(size.width * 0.65, size.height * 0.3),
      r * 0.15,
      Paint()..color = AppTheme.trueQiColor.withValues(alpha: 0.8),
    );
    // Back mountain.
    final back = Path()
      ..moveTo(0, baseY)
      ..lineTo(size.width * 0.4, size.height * 0.25)
      ..lineTo(size.width * 0.75, baseY)
      ..close();
    canvas.drawPath(back, Paint()..color = Colors.grey.shade400);
    // Front mountain.
    final front = Path()
      ..moveTo(0, baseY)
      ..lineTo(size.width * 0.55, size.height * 0.1)
      ..lineTo(size.width, baseY)
      ..close();
    canvas.drawPath(front, Paint()..color = Colors.grey.shade600);
    // Snow cap.
    final cap = Path()
      ..moveTo(size.width * 0.55, size.height * 0.1)
      ..lineTo(size.width * 0.45, size.height * 0.35)
      ..lineTo(size.width * 0.65, size.height * 0.35)
      ..close();
    canvas.drawPath(cap, Paint()..color = Colors.white);
    // Cloud.
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(size.width * 0.35, size.height * 0.55),
        width: size.width * 0.4,
        height: size.height * 0.12,
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.9),
    );
  }

  void _drawScroll(Canvas canvas, Size size, double r) {
    final cx = size.width / 2;
    final cy = size.height / 2;
    final body = Rect.fromCenter(
      center: Offset(cx, cy),
      width: size.width * 0.6,
      height: size.height * 0.7,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(body, Radius.circular(r * 0.08)),
      Paint()..color = Colors.grey.shade300,
    );
    canvas.drawRect(
      Rect.fromCenter(center: Offset(cx, body.top), width: body.width * 1.1, height: r * 0.15),
      Paint()..color = Colors.grey.shade500,
    );
    canvas.drawRect(
      Rect.fromCenter(center: Offset(cx, body.bottom), width: body.width * 1.1, height: r * 0.15),
      Paint()..color = Colors.grey.shade500,
    );
    // Lines.
    final line = Paint()
      ..color = Colors.grey.shade400
      ..strokeWidth = r * 0.04
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < 3; i++) {
      canvas.drawLine(
        Offset(cx - body.width * 0.3, cy - r * 0.2 + i * r * 0.2),
        Offset(cx + body.width * 0.3, cy - r * 0.2 + i * r * 0.2),
        line,
      );
    }
  }

  void _drawCauldron(Canvas canvas, Size size, double r) {
    final cx = size.width / 2;
    final baseY = size.height * 0.8;
    // Cauldron body.
    final body = Path()
      ..moveTo(cx - r * 0.5, baseY - r * 0.3)
      ..lineTo(cx - r * 0.4, baseY)
      ..lineTo(cx + r * 0.4, baseY)
      ..lineTo(cx + r * 0.5, baseY - r * 0.3)
      ..close();
    canvas.drawPath(body, Paint()..color = Colors.grey.shade600);
    // Rim.
    canvas.drawOval(
      Rect.fromCenter(center: Offset(cx, baseY - r * 0.3), width: r, height: r * 0.2),
      Paint()..color = Colors.grey.shade800,
    );
    // Steam.
    final steam = Paint()
      ..color = Colors.white.withValues(alpha: 0.7)
      ..style = PaintingStyle.stroke
      ..strokeWidth = r * 0.04
      ..strokeCap = StrokeCap.round;
    for (var i = -1; i <= 1; i++) {
      final x = cx + i * r * 0.2;
      final path = Path()
        ..moveTo(x, baseY - r * 0.5)
        ..quadraticBezierTo(x + r * 0.1, baseY - r * 0.7, x - r * 0.05, baseY - r * 0.9);
      canvas.drawPath(path, steam);
    }
  }

  @override
  bool shouldRepaint(covariant _EmptyIllustrationPainter old) =>
      old.illustration != illustration;
}

// ---------------------------------------------------------------------------
// 5. CoinStack — 3D 透视铜钱堆
// ---------------------------------------------------------------------------

/// 3D-ish stack of coins. The painter draws the side face (rectangles
/// stacked vertically) plus the top face (an ellipse) for each coin.
/// Use in shop/rewards displays.
class CoinStack extends StatefulWidget {
  const CoinStack({
    super.key,
    this.count = 5,
    this.color = const Color(0xFFD4A24C),
    this.size = 64,
    this.reducedMotionOverride,
  });
  final int count;
  final Color color;
  final double size;
  final bool? reducedMotionOverride;

  @override
  State<CoinStack> createState() => _CoinStackState();
}

class _CoinStackState extends State<CoinStack>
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
          const Duration(seconds: 4),
          userOverride: widget.reducedMotionOverride,
        ),
      ),
    );
    if (!AnimationUtils.reducedMotion(
      context,
      userOverride: widget.reducedMotionOverride,
    )) {
      _ctrl.repeat();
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
          animation: _ctrl,
          builder: (_, __) => CustomPaint(
            size: Size.square(widget.size),
            painter: _CoinStackPainter(
              count: widget.count,
              color: widget.color,
              progress: _ctrl.value,
            ),
          ),
        ),
      ),
    );
  }
}

class _CoinStackPainter extends CustomPainter {
  _CoinStackPainter({
    required this.count,
    required this.color,
    required this.progress,
  });
  final int count;
  final Color color;
  final double progress;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final w = size.width * 0.55;
    final h = size.height * 0.18;
    final coinH = size.height * 0.16;

    // Draw bottom-up.
    for (var i = count - 1; i >= 0; i--) {
      final y = c.dy + (i - count / 2) * coinH;
      final tilt = math.sin(progress * 2 * math.pi + i * 0.3) * 0.04;
      // Side face (rectangle).
      final rect = Rect.fromCenter(
        center: Offset(c.dx, y),
        width: w,
        height: h,
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(rect, Radius.circular(h * 0.18)),
        Paint()..color = Color.lerp(color, Colors.black, 0.2)!,
      );
      // Top face (ellipse).
      canvas.drawOval(
        Rect.fromCenter(center: Offset(c.dx + tilt * size.width, y - h * 0.5), width: w, height: h * 0.6),
        Paint()..color = color,
      );
      // Inner darker oval (the coin's "well").
      canvas.drawOval(
        Rect.fromCenter(center: Offset(c.dx + tilt * size.width, y - h * 0.5), width: w * 0.7, height: h * 0.4),
        Paint()..color = Color.lerp(color, Colors.black, 0.35)!,
      );
      // Square hole.
      canvas.drawRect(
        Rect.fromCenter(center: Offset(c.dx + tilt * size.width, y - h * 0.5), width: h * 0.18, height: h * 0.18),
        Paint()..color = Colors.white.withValues(alpha: 0.9),
      );
    }
    // Specular glow on top coin.
    canvas.drawCircle(
      Offset(c.dx - w * 0.3, c.dy - (count - 1) * coinH - h * 0.7),
      h * 0.2,
      Paint()
        ..color = Colors.white.withValues(alpha: 0.5)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, h * 0.15),
    );
  }

  @override
  bool shouldRepaint(covariant _CoinStackPainter old) =>
      old.count != count || old.color != color || old.progress != progress;
}

// ---------------------------------------------------------------------------
// 6. NotificationBadge — 数字徽章 + 脉冲动画
// ---------------------------------------------------------------------------

/// Round badge with a number and pulsing halo. Used for unread counts.
class NotificationBadge extends StatefulWidget {
  const NotificationBadge({
    super.key,
    required this.count,
    this.color = AppTheme.errorColor,
    this.size = 18,
    this.reducedMotionOverride,
  });
  final int count;
  final Color color;
  final double size;
  final bool? reducedMotionOverride;

  @override
  State<NotificationBadge> createState() => _NotificationBadgeState();
}

class _NotificationBadgeState extends State<NotificationBadge>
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
          const Duration(milliseconds: 1400),
          userOverride: widget.reducedMotionOverride,
        ),
      ),
    );
    if (!AnimationUtils.reducedMotion(
      context,
      userOverride: widget.reducedMotionOverride,
    )) {
      _ctrl.repeat();
    }
  }

  @override
  void dispose() {
    AnimationPool.disposeAll(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.count <= 0) return const SizedBox.shrink();
    final reduce = AnimationUtils.reducedMotion(
      context,
      userOverride: widget.reducedMotionOverride,
    );
    return SizedBox(
      width: widget.size * 1.6,
      height: widget.size * 1.6,
      child: Stack(
        alignment: Alignment.center,
        children: <Widget>[
          // Pulse ring.
          if (!reduce)
            RepaintBoundary(
              child: AnimatedBuilder(
                animation: _ctrl,
                builder: (_, __) {
                  final t = _ctrl.value;
                  final scale = 1 + t * 0.6;
                  final alpha = (1 - t) * 0.5;
                  return Transform.scale(
                    scale: scale,
                    child: Container(
                      width: widget.size,
                      height: widget.size,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: widget.color.withValues(alpha: alpha),
                      ),
                    ),
                  );
                },
              ),
            ),
          // Solid badge.
          Container(
            width: widget.size,
            height: widget.size,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: widget.color,
            ),
            alignment: Alignment.center,
            child: Text(
              widget.count > 99 ? '99+' : '${widget.count}',
              style: TextStyle(
                color: Colors.white,
                fontSize: widget.size * 0.5,
                fontWeight: FontWeight.w700,
                height: 1.0,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 7. CalligraphicDivider — 毛笔风分段线
// ---------------------------------------------------------------------------

/// A brushstroke-style section divider. Center line with two tapered ends.
class CalligraphicDivider extends StatelessWidget {
  const CalligraphicDivider({
    super.key,
    this.color = AppTheme.primaryColor,
    this.height = 24,
    this.label,
  });
  final Color color;
  final double height;
  final String? label;

  @override
  Widget build(BuildContext context) {
    if (label == null) {
      return SizedBox(
        height: height,
        child: CustomPaint(
          painter: _CalligraphicDividerPainter(color: color),
        ),
      );
    }
    return SizedBox(
      height: height,
      child: Row(
        children: <Widget>[
          Expanded(
            child: CustomPaint(
              painter: _CalligraphicDividerPainter(color: color),
            ),
          ),
          Padding(
            padding: EdgeInsets.symmetric(horizontal: height * 0.4),
            child: Text(
              label!,
              style: TextStyle(
                color: color,
                fontSize: height * 0.55,
                fontWeight: FontWeight.w600,
                letterSpacing: 4,
              ),
            ),
          ),
          Expanded(
            child: CustomPaint(
              painter: _CalligraphicDividerPainter(color: color),
            ),
          ),
        ],
      ),
    );
  }
}

class _CalligraphicDividerPainter extends CustomPainter {
  _CalligraphicDividerPainter({required this.color});
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final cy = size.height / 2;
    final w = size.width;
    // Tapered ends.
    final stroke = Paint()
      ..color = color
      ..strokeCap = StrokeCap.round;

    canvas.drawLine(
      Offset(0, cy),
      Offset(w * 0.2, cy),
      Paint()
        ..color = color.withValues(alpha: 0.35)
        ..strokeWidth = size.height * 0.12
        ..strokeCap = StrokeCap.round,
    );
    canvas.drawLine(
      Offset(w * 0.85, cy),
      Offset(w, cy),
      Paint()
        ..color = color.withValues(alpha: 0.35)
        ..strokeWidth = size.height * 0.12
        ..strokeCap = StrokeCap.round,
    );
    // Main thick middle.
    canvas.drawLine(
      Offset(w * 0.2, cy),
      Offset(w * 0.85, cy),
      Paint()
        ..color = color
        ..strokeWidth = size.height * 0.22
        ..strokeCap = StrokeCap.round,
    );
    // Center diamond.
    final d = size.height * 0.4;
    final diamond = Path()
      ..moveTo(w / 2, cy - d / 2)
      ..lineTo(w / 2 + d / 2, cy)
      ..lineTo(w / 2, cy + d / 2)
      ..lineTo(w / 2 - d / 2, cy)
      ..close();
    canvas.drawPath(diamond, Paint()..color = color);
  }

  @override
  bool shouldRepaint(covariant _CalligraphicDividerPainter old) =>
      old.color != color;
}

// ---------------------------------------------------------------------------
// 8. SealStamp — 旋转印章
// ---------------------------------------------------------------------------

/// Rotating square seal stamp. Drawn as a red square with a character
/// mark inside; rotates slowly clockwise. Use as decorative confirmation
/// indicator or for "已签到" stamps.
class SealStamp extends StatefulWidget {
  const SealStamp({
    super.key,
    this.size = 56,
    this.color = const Color(0xFFD32F2F),
    this.character = '印',
    this.reducedMotionOverride,
  });
  final double size;
  final Color color;
  final String character;
  final bool? reducedMotionOverride;

  @override
  State<SealStamp> createState() => _SealStampState();
}

class _SealStampState extends State<SealStamp>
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
          const Duration(seconds: 12),
          userOverride: widget.reducedMotionOverride,
        ),
      ),
    );
    if (!AnimationUtils.reducedMotion(
      context,
      userOverride: widget.reducedMotionOverride,
    )) {
      _ctrl.repeat();
    }
  }

  @override
  void dispose() {
    AnimationPool.disposeAll(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: SizedBox(
        width: widget.size,
        height: widget.size,
        child: AnimatedBuilder(
          animation: _ctrl,
          builder: (_, __) => Transform.rotate(
            angle: _ctrl.value * 2 * math.pi * 0.05,
            child: CustomPaint(
              size: Size.square(widget.size),
              painter: _SealStampPainter(
                color: widget.color,
                character: widget.character,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _SealStampPainter extends CustomPainter {
  _SealStampPainter({required this.color, required this.character});
  final Color color;
  final String character;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final r = math.min(size.width, size.height) / 2;
    // Drop-shadow.
    canvas.drawRect(
      Rect.fromCenter(center: Offset(c.dx, c.dy + r * 0.05), width: r * 1.6, height: r * 1.6),
      Paint()..color = Colors.black.withValues(alpha: 0.1),
    );
    // Outer border.
    final outer = Rect.fromCenter(center: c, width: r * 1.6, height: r * 1.6);
    canvas.drawRect(
      outer,
      Paint()..color = color,
    );
    // Inner border (slightly lighter).
    final inner = Rect.fromCenter(center: c, width: r * 1.4, height: r * 1.4);
    canvas.drawRect(
      inner,
      Paint()
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeWidth = r * 0.08,
    );
    // Character.
    final tp = TextPainter(
      text: TextSpan(
        text: character,
        style: TextStyle(
          color: Colors.white,
          fontSize: r * 1.0,
          fontWeight: FontWeight.w900,
          height: 1.0,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, c - Offset(tp.width / 2, tp.height / 2));
  }

  @override
  bool shouldRepaint(covariant _SealStampPainter old) =>
      old.color != color || old.character != character;
}

// ---------------------------------------------------------------------------
// 9. StatChip — 带图标的数字 chip
// ---------------------------------------------------------------------------

/// Compact stat chip — colored icon + number + label. Used for stats rows
/// on home_page, achievement details, etc.
class StatChip extends StatelessWidget {
  const StatChip({
    super.key,
    required this.value,
    required this.label,
    required this.color,
    required this.icon,
    this.size = 36,
  });
  final String value;
  final String label;
  final Color color;
  final IconData icon;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(size / 2),
        border: Border.all(color: color.withValues(alpha: 0.2)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Container(
            width: size * 0.7,
            height: size * 0.7,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: color.withValues(alpha: 0.15),
            ),
            child: Icon(icon, color: color, size: size * 0.45),
          ),
          const SizedBox(width: 6),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Text(
                value,
                style: TextStyle(
                  color: color,
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  height: 1.1,
                ),
              ),
              Text(
                label,
                style: TextStyle(color: color, fontSize: 10, height: 1.0),
              ),
            ],
          ),
        ],
      ),
    );
  }
}