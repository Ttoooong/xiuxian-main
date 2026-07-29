import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';
import '../animation_utils.dart';
import '../primitives/particle_field.dart';
import '../skill_icon_widget.dart';

/// 技能释放全屏特效 —— 按 [category] 切换 4 套视觉。
///
/// * `attack`  白色斜线剑气束 + 火花（前景） + 中心 burst
/// * `defense` 玄冰盾（六边形阵浮现 + 蓝色粒子）
/// * `support` 灵光（六瓣莲花旋转 + 绿色光点上升）
/// * `speed`   疾风（4 条弯曲风带 + 橙色速度线）
///
/// 总时长 1200ms：0-500ms 聚气，500-900ms 爆发，900-1200ms 散逸。
/// 完成后 [onComplete] 触发 + 自动 `Navigator.pop`（200ms 延迟保留末帧）。
Future<void> showSkillCast(
  BuildContext context, {
  required String category,
  required String skillName,
  VoidCallback? onComplete,
  bool? reducedMotionOverride,
}) {
  return Navigator.of(context, rootNavigator: true).push(
    PageRouteBuilder(
      opaque: false,
      barrierColor: Colors.transparent,
      barrierDismissible: false,
      pageBuilder: (_, __, ___) => _SkillCastOverlay(
        category: category,
        skillName: skillName,
        onComplete: onComplete,
        reducedMotionOverride: reducedMotionOverride,
      ),
      transitionDuration: const Duration(milliseconds: 100),
    ),
  );
}

class _SkillCastOverlay extends StatefulWidget {
  const _SkillCastOverlay({
    required this.category,
    required this.skillName,
    this.onComplete,
    this.reducedMotionOverride,
  });

  final String category;
  final String skillName;
  final VoidCallback? onComplete;
  final bool? reducedMotionOverride;

  @override
  State<_SkillCastOverlay> createState() => _SkillCastOverlayState();
}

class _SkillCastOverlayState extends State<_SkillCastOverlay>
    with SingleTickerProviderStateMixin {
  static const Duration _total = Duration(milliseconds: 1200);
  static const Duration _popDelay = Duration(milliseconds: 200);

  late final AnimationController _ctrl;
  bool _completed = false;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationPool.register(
      this,
      AnimationController(
        vsync: this,
        duration: AnimationUtils.safeDuration(
          context,
          _total,
          userOverride: widget.reducedMotionOverride,
        ),
      ),
    );
    _ctrl.addStatusListener(_onStatus);
    _ctrl.forward();
  }

  void _onStatus(AnimationStatus s) {
    if (s == AnimationStatus.completed && !_completed) {
      _completed = true;
      widget.onComplete?.call();
      if (mounted) {
        Future.delayed(_popDelay, () {
          if (mounted) Navigator.of(context).pop();
        });
      }
    }
  }

  @override
  void dispose() {
    _ctrl.removeStatusListener(_onStatus);
    AnimationPool.disposeAll(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: AnimatedBuilder(
        animation: _ctrl,
        builder: (context, _) {
          final t = _ctrl.value;
          return Stack(
            fit: StackFit.expand,
            children: [
              _CenterGlyphLayer(category: widget.category, t: t),
              _CategoryBurstLayer(category: widget.category, t: t),
              if (t >= 0.42 && t <= 0.95)
                Positioned.fill(
                  child: IgnorePointer(
                    child: _CategoryParticleLayer(
                      category: widget.category,
                      t: t,
                    ),
                  ),
                ),
              _SkillLabelLayer(name: widget.skillName, t: t),
            ],
          );
        },
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 中心 glyph（始终存在，按 category 切色）
// ---------------------------------------------------------------------------

class _CenterGlyphLayer extends StatelessWidget {
  const _CenterGlyphLayer({required this.category, required this.t});
  final String category;
  final double t;

  @override
  Widget build(BuildContext context) {
    // 0..0.5 缩放放大；0.5..0.8 维持；0.8..1.0 渐隐
    final scale = t < 0.5
        ? 0.4 + Curves.easeOutBack.transform(t / 0.5) * 0.7
        : 1.1;
    final opacity = t < 0.5
        ? (t / 0.5).clamp(0.0, 1.0)
        : (t > 0.8 ? (1 - (t - 0.8) / 0.2).clamp(0.0, 1.0) : 1.0);

    final glow = _categoryColor(category);

    return Positioned.fill(
      child: IgnorePointer(
        child: Center(
          child: Opacity(
            opacity: opacity,
            child: Transform.scale(
              scale: scale,
              child: Container(
                width: 140,
                height: 140,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      glow.withValues(alpha: 0.4),
                      glow.withValues(alpha: 0.0),
                    ],
                  ),
                ),
                child: Center(
                  child: SkillIconWidget(
                    category: category,
                    level: 6,
                    size: 96,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

Color _categoryColor(String category) {
  switch (category) {
    case 'attack':
      return Colors.white;
    case 'defense':
      return Colors.lightBlueAccent;
    case 'support':
      return AppTheme.stepsColor;
    case 'speed':
      return Colors.orange;
    default:
      return AppTheme.primaryColor;
  }
}

// ---------------------------------------------------------------------------
// 类别专属爆发层
// ---------------------------------------------------------------------------

class _CategoryBurstLayer extends StatelessWidget {
  const _CategoryBurstLayer({required this.category, required this.t});
  final String category;
  final double t;

  @override
  Widget build(BuildContext context) {
    return Positioned.fill(
      child: IgnorePointer(
        child: CustomPaint(
          painter: _SkillCastPainter(category: category, t: t),
        ),
      ),
    );
  }
}

class _SkillCastPainter extends CustomPainter {
  _SkillCastPainter({required this.category, required this.t});
  final String category;
  final double t;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final burstT = ((t - 0.45) / 0.35).clamp(0.0, 1.0);
    if (burstT <= 0) return;
    switch (category) {
      case 'attack':
        _drawAttack(canvas, c, burstT, size);
        break;
      case 'defense':
        _drawDefense(canvas, c, burstT, size);
        break;
      case 'support':
        _drawSupport(canvas, c, burstT, size);
        break;
      case 'speed':
        _drawSpeed(canvas, c, burstT, size);
        break;
    }
  }

  // attack: 白色斜线束 + 火星（细长剑气从中心向四边放射）
  void _drawAttack(Canvas canvas, Offset c, double burstT, Size size) {
    final maxR = math.max(size.width, size.height) * 0.55;
    final radius = maxR * Curves.easeOutCubic.transform(burstT);
    final intensity = math.sin(burstT * math.pi);
    final color = Colors.white;
    const slashes = 6;
    for (var i = 0; i < slashes; i++) {
      final theta = i * 2 * math.pi / slashes + math.pi / 12;
      final len = radius * (0.55 + (i.isEven ? 0.0 : 0.2));
      final p1 = Offset(
        c.dx + 30 * math.cos(theta),
        c.dy + 30 * math.sin(theta),
      );
      final p2 = Offset(
        c.dx + len * math.cos(theta),
        c.dy + len * math.sin(theta),
      );
      canvas.drawLine(
        p1,
        p2,
        Paint()
          ..color = color.withValues(alpha: 0.85 * intensity)
          ..strokeWidth = 6
          ..strokeCap = StrokeCap.round
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4),
      );
      canvas.drawLine(
        p1,
        p2,
        Paint()
          ..color = color.withValues(alpha: intensity)
          ..strokeWidth = 2,
      );
    }
  }

  // defense: 玄冰盾（六边形阵浮现）
  void _drawDefense(Canvas canvas, Offset c, double burstT, Size size) {
    final maxR = math.min(size.width, size.height) * 0.35;
    final radius = maxR * Curves.easeOutCubic.transform(burstT);
    final color = Colors.lightBlueAccent;
    final p = Paint()
      ..color = color.withValues(alpha: 0.75)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    void hex(double r, double rotation) {
      final path = Path();
      for (var i = 0; i < 6; i++) {
        final theta = math.pi / 6 + i * math.pi / 3 + rotation;
        final x = c.dx + r * math.cos(theta);
        final y = c.dy + r * math.sin(theta);
        if (i == 0) {
          path.moveTo(x, y);
        } else {
          path.lineTo(x, y);
        }
      }
      path.close();
      canvas.drawPath(path, p);
    }

    hex(radius, 0);
    hex(radius * 0.75, math.pi / 6);
    hex(radius * 0.5, 0);
    // central flash
    canvas.drawCircle(
      c,
      radius * 0.15,
      Paint()
        ..color = color.withValues(alpha: 0.9)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 12),
    );
  }

  // support: 六瓣莲花旋转 + 中心光柱
  void _drawSupport(Canvas canvas, Offset c, double burstT, Size size) {
    final maxR = math.min(size.width, size.height) * 0.32;
    final radius = maxR * Curves.easeOutCubic.transform(burstT);
    final color = AppTheme.stepsColor;
    final petalPaint = Paint()
      ..color = color.withValues(alpha: 0.6 + burstT * 0.4)
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6);
    const petalCount = 6;
    final rotation = burstT * math.pi;
    for (var i = 0; i < petalCount; i++) {
      final theta = i * 2 * math.pi / petalCount + rotation;
      final p = Offset(
        c.dx + radius * 0.6 * math.cos(theta),
        c.dy + radius * 0.6 * math.sin(theta),
      );
      canvas.drawCircle(p, radius * 0.35, petalPaint);
    }
    // Center beam (vertical light column)
    final beam = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          Colors.transparent,
          color.withValues(alpha: 0.7),
          Colors.transparent,
        ],
      ).createShader(
        Rect.fromCenter(
          center: c,
          width: radius * 1.6,
          height: size.height,
        ),
      );
    canvas.drawRect(
      Rect.fromCenter(
        center: c,
        width: radius * 1.6,
        height: size.height,
      ),
      beam,
    );
  }

  // speed: 4 条弯曲风带 + 速度线
  void _drawSpeed(Canvas canvas, Offset c, double burstT, Size size) {
    final maxR = math.max(size.width, size.height) * 0.55;
    final color = Colors.orange;
    final intensity = math.sin(burstT * math.pi);
    const bandCount = 4;
    for (var i = 0; i < bandCount; i++) {
      final phase = (i / bandCount) * 2 * math.pi;
      final r = maxR * (0.4 + i * 0.12) * Curves.easeOutCubic.transform(burstT);
      final path = Path();
      for (var s = 0; s <= 40; s++) {
        final u = s / 40;
        final theta = phase + u * math.pi * 2;
        final rr = r * (1 - u * 0.3);
        final x = c.dx + rr * math.cos(theta);
        final y = c.dy + rr * math.sin(theta);
        if (s == 0) {
          path.moveTo(x, y);
        } else {
          path.lineTo(x, y);
        }
      }
      canvas.drawPath(
        path,
        Paint()
          ..color = color.withValues(alpha: 0.55 * intensity)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3
          ..strokeCap = StrokeCap.round,
      );
    }
    // Speed lines radiating
    const lineCount = 12;
    for (var i = 0; i < lineCount; i++) {
      final theta = i * 2 * math.pi / lineCount;
      final p1 = Offset(c.dx + 50 * math.cos(theta), c.dy + 50 * math.sin(theta));
      final p2 = Offset(
        c.dx + maxR * 0.7 * math.cos(theta),
        c.dy + maxR * 0.7 * math.sin(theta),
      );
      canvas.drawLine(
        p1,
        p2,
        Paint()
          ..color = Colors.white.withValues(alpha: 0.4 * intensity)
          ..strokeWidth = 1.4,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _SkillCastPainter old) =>
      old.t != t || old.category != category;
}

// ---------------------------------------------------------------------------
// 类别粒子层
// ---------------------------------------------------------------------------

class _CategoryParticleLayer extends StatelessWidget {
  const _CategoryParticleLayer({required this.category, required this.t});
  final String category;
  final double t;

  @override
  Widget build(BuildContext context) {
    final cfg = switch (category) {
      'attack' => (
        count: 30,
        color: Colors.white,
        shape: ParticleShape.sparkle,
        lifetime: Duration(milliseconds: 700),
      ),
      'defense' => (
        count: 40,
        color: Colors.lightBlueAccent,
        shape: ParticleShape.circle,
        lifetime: Duration(milliseconds: 900),
      ),
      'support' => (
        count: 30,
        color: AppTheme.stepsColor,
        shape: ParticleShape.circle,
        lifetime: Duration(milliseconds: 900),
      ),
      'speed' => (
        count: 50,
        color: Colors.orange,
        shape: ParticleShape.star,
        lifetime: Duration(milliseconds: 600),
      ),
      _ => (
        count: 30,
        color: AppTheme.primaryColor,
        shape: ParticleShape.sparkle,
        lifetime: Duration(milliseconds: 700),
      ),
    };

    return ParticleField(
      key: ValueKey('skill_cast_${category}_$t'),
      count: cfg.count,
      mode: ParticleMode.burst,
      color: cfg.color,
      shape: cfg.shape,
      sizeRange: const Size(2, 6),
      lifetime: cfg.lifetime,
      maxParticles: 80,
    );
  }
}

// ---------------------------------------------------------------------------
// 技能名 + 文字层
// ---------------------------------------------------------------------------

class _SkillLabelLayer extends StatelessWidget {
  const _SkillLabelLayer({required this.name, required this.t});
  final String name;
  final double t;

  @override
  Widget build(BuildContext context) {
    final fadeT = ((t - 0.55) / 0.25).clamp(0.0, 1.0);
    final eased = Curves.easeOutCubic.transform(fadeT);
    return Positioned(
      left: 0,
      right: 0,
      bottom: 80 + (1 - eased) * 24,
      child: IgnorePointer(
        child: Center(
          child: Opacity(
            opacity: eased,
            child: Text(
              name,
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 22,
                fontWeight: FontWeight.w700,
                letterSpacing: 4,
                shadows: [
                  Shadow(blurRadius: 12, color: Colors.black54),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}