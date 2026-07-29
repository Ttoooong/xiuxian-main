import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';
import '../animation_utils.dart';

/// 飞剑首屏（首 UI）—— 全屏 splash。
///
/// 视觉：玄色星空底 + 一柄飞剑沿弧线斜飞过屏幕（带光带拖尾 + 火星），
/// 飞剑出屏后居中标题 "修真养生录" 金光淡入。总时长 ~2400ms。
///
/// 用法：在 `main.dart` 冷启动时挂在第一帧 `addPostFrameCallback` 中，
/// `Navigator.push` 一个全屏路由即可。调用方传入 [onComplete]，动画走到
/// 末尾后由调用方负责 `Navigator.pop`。
///
/// a11y：尊重 [MediaQueryData.disableAnimations] 与可选的
/// [reducedMotionOverride]，开启时所有控制器压缩到 1ms（视觉静止，仍走完
/// 业务回调）。
Future<void> showFlyingSwordIntro(
  BuildContext context, {
  VoidCallback? onComplete,
  bool? reducedMotionOverride,
}) {
  return Navigator.of(context, rootNavigator: true).push(
    PageRouteBuilder(
      opaque: true,
      barrierColor: Colors.transparent,
      barrierDismissible: false,
      pageBuilder: (_, __, ___) => FlyingSwordIntro(
        onComplete: onComplete,
        reducedMotionOverride: reducedMotionOverride,
      ),
      transitionDuration: const Duration(milliseconds: 200),
    ),
  );
}

/// 飞剑飞行路径（贝塞尔曲线，在画布归一化坐标 [0..1] 内定义）。
class _SwordPath {
  const _SwordPath();

  static const Offset p0 = Offset(-0.15, 1.10); // 起点：左下外
  static const Offset p1 = Offset(0.55, 0.20); // 控制点：弧顶偏上
  static const Offset p2 = Offset(1.15, -0.05); // 终点：右上外

  /// 飞剑在场区间在总进度中的占比。其余时段不绘制飞剑本体。
  static const double flyEnd = 0.7;

  /// 在 0..1 之间插值（飞剑在场区间的归一化进度）。
  static Offset tipAt(double flyT) {
    final u = 1 - flyT;
    return Offset(
      u * u * p0.dx + 2 * u * flyT * p1.dx + flyT * flyT * p2.dx,
      u * u * p0.dy + 2 * u * flyT * p1.dy + flyT * flyT * p2.dy,
    );
  }
}

/// 飞剑首屏 widget。
///
/// 四个动画层：
///   1. 背景层：径向渐变 + 星点（time 驱动微弱 twinkle）。
///   2. 飞剑 + 拖尾：剑身沿贝塞尔曲线斜飞过屏幕，刀身带青光描边，
///      拖尾是一条宽度衰减、alpha 衰减的渐变 ribbon。
///   3. 飞剑头部火星（自带小粒子发射器）。
///   4. 标题：飞剑快出屏时金色 "修真养生录" 居中淡入 + 字外发光。
class FlyingSwordIntro extends StatefulWidget {
  const FlyingSwordIntro({
    super.key,
    this.onComplete,
    this.reducedMotionOverride,
  });

  final VoidCallback? onComplete;
  final bool? reducedMotionOverride;

  @override
  State<FlyingSwordIntro> createState() => _FlyingSwordIntroState();
}

class _FlyingSwordIntroState extends State<FlyingSwordIntro>
    with SingleTickerProviderStateMixin {
  // 总时长 2400ms。Phase 1（飞剑飞越）0-1680ms，Phase 2（标题淡入 +
  // 持续）1680-2400ms。
  static const Duration _total = Duration(milliseconds: 2400);

  late final AnimationController _controller;
  late final math.Random _rng;
  List<_Star> _stars = const [];
  bool _completed = false;

  @override
  void initState() {
    super.initState();
    _rng = math.Random(7); // 固定种子保证星点位置稳定
    _stars = _makeStars(60);

    final duration = AnimationUtils.safeDuration(
      context,
      _total,
      userOverride: widget.reducedMotionOverride,
    );
    _controller = AnimationPool.register(
      this,
      AnimationController(vsync: this, duration: duration),
    );
    _controller.addStatusListener(_onStatus);
    _controller.forward();
  }

  void _onStatus(AnimationStatus s) {
    if (s == AnimationStatus.completed && !_completed) {
      _completed = true;
      widget.onComplete?.call();
    }
  }

  List<_Star> _makeStars(int n) {
    return List.generate(n, (i) {
      return _Star(
        dx: _rng.nextDouble(),
        dy: _rng.nextDouble(),
        radius: 0.4 + _rng.nextDouble() * 1.2,
        phase: _rng.nextDouble(),
        color: i.isEven ? Colors.white : AppTheme.trueQiColor,
      );
    });
  }

  @override
  void dispose() {
    _controller.removeStatusListener(_onStatus);
    AnimationPool.disposeAll(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: AnimatedBuilder(
        animation: _controller,
        builder: (context, _) {
          final t = _controller.value;
          return Stack(
            fit: StackFit.expand,
            children: [
              _BackgroundLayer(stars: _stars, time: t),
              if (t > 0 && t < _SwordPath.flyEnd)
                Positioned.fill(
                  child: IgnorePointer(
                    child: _SwordTrailParticleLayer(progress: t),
                  ),
                ),
              Positioned.fill(
                child: IgnorePointer(
                  child: CustomPaint(
                    painter: _FlyingSwordPainter(
                      progress: t,
                      glowColor: AppTheme.trueQiColor,
                      bladeColor: const Color(0xFFE0F7FF),
                      handleColor: const Color(0xFF3E2723),
                    ),
                  ),
                ),
              ),
              _TitleLayer(
                progress: t,
                text: '修真养生录',
                subtitle: '飞剑腾云 · 道法自然',
              ),
            ],
          );
        },
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 背景层：深空径向渐变 + 静态星点（带微弱 twinkle）
// ---------------------------------------------------------------------------

class _Star {
  const _Star({
    required this.dx,
    required this.dy,
    required this.radius,
    required this.phase,
    required this.color,
  });
  final double dx;
  final double dy;
  final double radius;
  final double phase;
  final Color color;
}

class _BackgroundLayer extends StatelessWidget {
  const _BackgroundLayer({required this.stars, required this.time});
  final List<_Star> stars;
  final double time;

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: CustomPaint(
        painter: _BackgroundPainter(stars: stars, time: time),
        size: Size.infinite,
      ),
    );
  }
}

class _BackgroundPainter extends CustomPainter {
  _BackgroundPainter({required this.stars, required this.time});
  final List<_Star> stars;
  final double time;

  @override
  void paint(Canvas canvas, Size size) {
    // 1) 深空径向渐变：中心略亮紫，外围墨蓝。
    final bg = Paint()
      ..shader = RadialGradient(
        center: const Alignment(0, -0.2),
        radius: 1.1,
        colors: const [
          Color(0xFF1A0F33),
          Color(0xFF0B0820),
          Color(0xFF05030F),
        ],
        stops: const [0.0, 0.55, 1.0],
      ).createShader(Offset.zero & size);
    canvas.drawRect(Offset.zero & size, bg);

    // 2) 顶部一道金辉（呼应"修真"主题）。
    final topGlow = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          AppTheme.trueQiColor.withValues(alpha: 0.12),
          Colors.transparent,
        ],
      ).createShader(Offset.zero & size);
    canvas.drawRect(Offset.zero & size, topGlow);

    // 3) 星点。
    for (final s in stars) {
      final tw = (math.sin((time * 2 * math.pi) + s.phase) + 1) / 2;
      final paint = Paint()
        ..color = s.color.withValues(alpha: 0.35 + tw * 0.5)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, s.radius * 0.6);
      canvas.drawCircle(
        Offset(s.dx * size.width, s.dy * size.height),
        s.radius + tw * 0.6,
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _BackgroundPainter old) =>
      old.time != time || old.stars != stars;
}

// ---------------------------------------------------------------------------
// 飞剑 + 拖尾 painter
// ---------------------------------------------------------------------------

/// 一柄飞剑沿 [_SwordPath] 从屏幕左下飞到右上，超出 `_SwordPath.flyEnd`
/// 后停止绘制（标题层接管视觉）。
class _FlyingSwordPainter extends CustomPainter {
  _FlyingSwordPainter({
    required this.progress,
    required this.glowColor,
    required this.bladeColor,
    required this.handleColor,
  });

  final double progress;
  final Color glowColor;
  final Color bladeColor;
  final Color handleColor;

  @override
  void paint(Canvas canvas, Size size) {
    if (progress <= 0 || progress >= _SwordPath.flyEnd) return;

    final flyT = (progress / _SwordPath.flyEnd).clamp(0.0, 1.0);
    final fadeIn = (flyT / 0.15).clamp(0.0, 1.0);

    final tip = _SwordPath.tipAt(flyT);
    final ahead = _SwordPath.tipAt((flyT + 0.01).clamp(0.0, 1.0));
    final angle = math.atan2(ahead.dy - tip.dy, ahead.dx - tip.dx);

    // 拖尾：从剑身位置往回数若干点。
    const trailLen = 26;
    final trail = <Offset>[];
    for (var i = 0; i < trailLen; i++) {
      final tBack = (flyT - i * 0.012).clamp(0.0, 1.0);
      trail.add(_SwordPath.tipAt(tBack));
    }

    _drawTrail(canvas, size, trail, fadeIn);
    _drawSword(
      canvas,
      tip.scale(size.width, size.height),
      angle,
      fadeIn: fadeIn,
      swordLen: math.min(size.width, size.height) * 0.22,
    );
  }

  /// 拖尾：宽度衰减、alpha 衰减的双层 ribbon（外层柔光 + 内层亮线）。
  void _drawTrail(Canvas canvas, Size size, List<Offset> trail, double alpha) {
    if (trail.length < 2) return;
    final scaled = trail
        .map((p) => Offset(p.dx * size.width, p.dy * size.height))
        .toList();

    // 第一遍：外层柔光。
    for (var i = 0; i < scaled.length - 1; i++) {
      final t = i / scaled.length;
      final w = (1 - t) * 18 + 2;
      final paint = Paint()
        ..color = glowColor.withValues(alpha: (1 - t) * 0.45 * alpha)
        ..strokeWidth = w
        ..strokeCap = StrokeCap.round
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 8);
      canvas.drawLine(scaled[i], scaled[i + 1], paint);
    }

    // 第二遍：核心亮线。
    for (var i = 0; i < scaled.length - 1; i++) {
      final t = i / scaled.length;
      final w = (1 - t) * 5 + 1;
      final paint = Paint()
        ..color = Colors.white.withValues(alpha: (1 - t) * 0.9 * alpha)
        ..strokeWidth = w
        ..strokeCap = StrokeCap.round;
      canvas.drawLine(scaled[i], scaled[i + 1], paint);
    }
  }

  /// 绘制飞剑。坐标系：剑尖在 origin，剑身朝 -X 方向延伸（之后用
  /// `canvas.rotate` 旋转到弧线切线方向）。
  void _drawSword(
    Canvas canvas,
    Offset tipScreen,
    double angle, {
    required double fadeIn,
    required double swordLen,
  }) {
    canvas.save();
    canvas.translate(tipScreen.dx, tipScreen.dy);
    canvas.rotate(angle);

    final bladeLen = swordLen;
    final bladeWidth = swordLen * 0.11;
    final guardLen = swordLen * 0.18;
    final guardWidth = swordLen * 0.16;
    final handleLen = swordLen * 0.22;
    final pommelSize = swordLen * 0.06;
    final tasselLen = swordLen * 0.18;

    // 1) 外发光（光晕）。
    final aura = Paint()
      ..color = glowColor.withValues(alpha: 0.55 * fadeIn)
      ..maskFilter = MaskFilter.blur(BlurStyle.normal, bladeLen * 0.16);
    canvas.drawCircle(Offset(-bladeLen * 0.45, 0), bladeLen * 0.55, aura);

    // 2) 剑身（菱形刀刃）。
    final blade = Path()
      ..moveTo(0, 0)
      ..lineTo(-bladeLen * 0.85, -bladeWidth * 0.5)
      ..lineTo(-bladeLen * 0.7, 0)
      ..lineTo(-bladeLen * 0.85, bladeWidth * 0.5)
      ..close();
    final bladePaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          bladeColor,
          Colors.white,
          const Color(0xFFB0E0FF),
        ],
        stops: const [0.0, 0.5, 1.0],
      ).createShader(
        Rect.fromLTWH(-bladeLen, -bladeWidth, bladeLen, bladeWidth * 2),
      );
    canvas.drawPath(blade, bladePaint);

    // 剑身中线高光。
    final hl = Paint()
      ..color = Colors.white.withValues(alpha: 0.9 * fadeIn)
      ..strokeWidth = bladeWidth * 0.18
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(-bladeLen * 0.05, 0),
      Offset(-bladeLen * 0.78, 0),
      hl,
    );

    // 剑身描边（青光）。
    final bladeEdge = Paint()
      ..color = glowColor.withValues(alpha: 0.85 * fadeIn)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    canvas.drawPath(blade, bladeEdge);

    // 3) 护手（横条）。
    final guard = Rect.fromCenter(
      center: Offset(-bladeLen * 0.88, 0),
      width: guardLen,
      height: guardWidth,
    );
    final guardPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [glowColor, const Color(0xFFFFE082), glowColor],
      ).createShader(guard);
    canvas.drawRRect(
      RRect.fromRectAndRadius(guard, Radius.circular(guardWidth * 0.18)),
      guardPaint,
    );

    // 4) 握柄。
    final handle = Rect.fromLTWH(
      -bladeLen * 0.88 - handleLen,
      -bladeWidth * 0.4,
      handleLen,
      bladeWidth * 0.8,
    );
    canvas.drawRect(
      handle,
      Paint()
        ..color = handleColor
        ..style = PaintingStyle.fill,
    );
    // 握柄缠绕纹。
    final wrap = Paint()
      ..color = glowColor.withValues(alpha: 0.75 * fadeIn)
      ..strokeWidth = 1.2
      ..style = PaintingStyle.stroke;
    for (var i = 0; i < 5; i++) {
      final x = handle.left + (i + 0.5) * (handle.width / 5);
      canvas.drawLine(Offset(x, handle.top), Offset(x, handle.bottom), wrap);
    }

    // 5) 剑首圆盘。
    final pommel = Offset(handle.left, 0);
    canvas.drawCircle(pommel, pommelSize, Paint()..color = glowColor);
    canvas.drawCircle(
      pommel,
      pommelSize * 0.5,
      Paint()..color = Colors.white.withValues(alpha: 0.85),
    );

    // 6) 流苏（飘向剑柄后方）。
    final tasselPath = Path()
      ..moveTo(pommel.dx, 0)
      ..quadraticBezierTo(
        pommel.dx - tasselLen * 0.6,
        tasselLen * 0.25,
        pommel.dx - tasselLen,
        tasselLen * 0.55,
      )
      ..quadraticBezierTo(
        pommel.dx - tasselLen * 0.6,
        tasselLen * 0.85,
        pommel.dx - tasselLen * 0.9,
        tasselLen,
      );
    final tasselPaint = Paint()
      ..color = const Color(0xFFE53935).withValues(alpha: 0.9 * fadeIn)
      ..style = PaintingStyle.stroke
      ..strokeWidth = tasselLen * 0.08
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(tasselPath, tasselPaint);

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _FlyingSwordPainter old) =>
      old.progress != progress;
}

// ---------------------------------------------------------------------------
// 飞剑头部火星粒子
// ---------------------------------------------------------------------------

class _SwordTrailParticleLayer extends StatefulWidget {
  const _SwordTrailParticleLayer({required this.progress});
  final double progress;

  @override
  State<_SwordTrailParticleLayer> createState() =>
      _SwordTrailParticleLayerState();
}

class _SwordTrailParticleLayerState extends State<_SwordTrailParticleLayer>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  final List<_Spark> _sparks = [];
  late final math.Random _rng;

  @override
  void initState() {
    super.initState();
    _rng = math.Random();
    _ctrl = AnimationPool.register(
      this,
      AnimationController(
        vsync: this,
        duration: const Duration(milliseconds: 800),
      ),
    );
    _ctrl.addListener(_tick);
    _ctrl.repeat();
  }

  void _tick() {
    if (!mounted) return;
    final visible = widget.progress > 0 && widget.progress < _SwordPath.flyEnd;
    if (!visible) {
      if (_sparks.isNotEmpty) {
        _sparks.clear();
        setState(() {});
      }
      return;
    }

    final flyT = (widget.progress / _SwordPath.flyEnd).clamp(0.0, 1.0);
    final tip = _SwordPath.tipAt(flyT);

    for (var i = 0; i < 2; i++) {
      _sparks.add(_Spark(
        x: tip.dx + (_rng.nextDouble() - 0.5) * 0.04,
        y: tip.dy + (_rng.nextDouble() - 0.5) * 0.04,
        vx: (_rng.nextDouble() - 0.5) * 0.25,
        vy: (_rng.nextDouble() - 0.5) * 0.25,
        life: 0,
        size: 1.5 + _rng.nextDouble() * 2.5,
        color: i.isEven ? AppTheme.trueQiColor : Colors.white,
      ));
    }

    for (final s in _sparks) {
      s.life += 1 / 60 / 0.8;
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.92;
      s.vy *= 0.92;
    }
    _sparks.removeWhere((s) => s.life >= 1);
    setState(() {});
  }

  @override
  void dispose() {
    _ctrl.removeListener(_tick);
    AnimationPool.disposeAll(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, c) {
        return RepaintBoundary(
          child: CustomPaint(
            size: c.biggest,
            painter: _SparkPainter(sparks: _sparks, size: c.biggest),
          ),
        );
      },
    );
  }
}

class _Spark {
  _Spark({
    required this.x,
    required this.y,
    required this.vx,
    required this.vy,
    required this.life,
    required this.size,
    required this.color,
  });
  double x, y, vx, vy, life, size;
  final Color color;
}

class _SparkPainter extends CustomPainter {
  _SparkPainter({required this.sparks, required this.size});
  final List<_Spark> sparks;
  final Size size;

  @override
  void paint(Canvas canvas, Size s) {
    for (final p in sparks) {
      final fade = (1 - p.life).clamp(0.0, 1.0);
      canvas.drawCircle(
        Offset(p.x * s.width, p.y * s.height),
        p.size * 1.6,
        Paint()
          ..color = p.color.withValues(alpha: 0.4 * fade)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2),
      );
      canvas.drawCircle(
        Offset(p.x * s.width, p.y * s.height),
        p.size,
        Paint()..color = p.color.withValues(alpha: fade),
      );
    }
  }

  @override
  bool shouldRepaint(covariant _SparkPainter old) => true;
}

// ---------------------------------------------------------------------------
// 标题层：飞剑出屏前金色字淡入 + 字外辉光
// ---------------------------------------------------------------------------

class _TitleLayer extends StatelessWidget {
  const _TitleLayer({
    required this.progress,
    required this.text,
    required this.subtitle,
  });
  final double progress;
  final String text;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    // 标题淡入区间 0.62..0.92。
    final appearT = ((progress - 0.62) / 0.30).clamp(0.0, 1.0);
    final eased = Curves.easeOutCubic.transform(appearT);
    final opacity = eased;
    final lift = (1 - eased) * 16;

    return Positioned.fill(
      child: IgnorePointer(
        child: Center(
          child: Opacity(
            opacity: opacity,
            child: Transform.translate(
              offset: Offset(0, lift),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    text,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 44,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 8,
                      shadows: [
                        Shadow(
                          color: AppTheme.trueQiColor.withValues(alpha: 0.9),
                          blurRadius: 24,
                        ),
                        Shadow(
                          color: AppTheme.primaryColor.withValues(alpha: 0.6),
                          blurRadius: 16,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    subtitle,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: AppTheme.trueQiColor.withValues(alpha: 0.85),
                      fontSize: 13,
                      letterSpacing: 6,
                      shadows: [
                        Shadow(
                          color: Colors.black.withValues(alpha: 0.6),
                          blurRadius: 6,
                        ),
                      ],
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