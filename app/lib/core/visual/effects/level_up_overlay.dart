import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';
import '../animation_utils.dart';
import '../primitives/counter_text.dart';
import '../primitives/glow_orb.dart';
import '../primitives/particle_field.dart';
import '../primitives/pulse_ring.dart';
import '../primitives/shockwave.dart';

/// 等级提升全屏特效 —— 暗色晕染 + 数字 spring 弹跳 + 光环涟漪 + 粒子爆发 + 副标题。
///
/// 阶段（总时长 1800ms）：
///   * 0.00..0.20  暗色 radial vignette + 中心 GlowOrb 渐入
///   * 0.18..0.55  [from]→[to] 数字 spring 弹跳（带"+ N 级"后缀）
///   * 0.30..0.60  同心 PulseRing 涟漪 + 全屏粒子爆发（trueQi 金）
///   * 0.45..0.85  副标题（"境界提升"/自定义）fade + 上移
///   * 0.85..1.00  静帧保留 → 自动 `Navigator.pop` + [onComplete]
///
/// 中点（t≈0.45）触发一次性 [triggerShockwave] 做触觉反馈。
Future<void> showLevelUp(
  BuildContext context, {
  required int from,
  required int to,
  String title = '境界提升',
  String? subtitle,
  Color color = AppTheme.trueQiColor,
  VoidCallback? onComplete,
  bool? reducedMotionOverride,
}) {
  return Navigator.of(context, rootNavigator: true).push(
    PageRouteBuilder(
      opaque: false,
      barrierColor: Colors.transparent,
      barrierDismissible: false,
      pageBuilder: (_, __, ___) => _LevelUpOverlay(
        from: from,
        to: to,
        title: title,
        subtitle: subtitle,
        color: color,
        onComplete: onComplete,
        reducedMotionOverride: reducedMotionOverride,
      ),
      transitionDuration: const Duration(milliseconds: 100),
    ),
  );
}

class _LevelUpOverlay extends StatefulWidget {
  const _LevelUpOverlay({
    required this.from,
    required this.to,
    required this.title,
    required this.subtitle,
    required this.color,
    this.onComplete,
    this.reducedMotionOverride,
  });

  final int from;
  final int to;
  final String title;
  final String? subtitle;
  final Color color;
  final VoidCallback? onComplete;
  final bool? reducedMotionOverride;

  @override
  State<_LevelUpOverlay> createState() => _LevelUpOverlayState();
}

class _LevelUpOverlayState extends State<_LevelUpOverlay>
    with SingleTickerProviderStateMixin {
  static const Duration _total = Duration(milliseconds: 1800);
  static const Duration _popDelay = Duration(milliseconds: 220);

  late final AnimationController _ctrl;
  late final Animation<double> _numberScale;
  bool _completed = false;
  bool _shockFired = false;
  bool _ring1Fired = false;
  bool _ring2Fired = false;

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
    // 数字 spring：1.15 → 0.95 → 1.05 → 1.0 衰减震荡
    _numberScale = Tween<double>(begin: 0.4, end: 1.0).animate(
      CurvedAnimation(
        parent: _ctrl,
        curve: const Interval(
          0.18 / 1.0,
          0.55 / 1.0,
          curve: _SpringCurve(),
        ),
      ),
    );
    _ctrl.addStatusListener(_onStatus);
    _ctrl.addListener(_onTick);
    _ctrl.forward();
  }

  void _onTick() {
    final t = _ctrl.value;
    if (!_shockFired && t >= 0.45 && t < 0.5) {
      _shockFired = true;
      triggerShockwave(
        context,
        intensity: 0.5,
        whiteFlash: true,
        shakeDuration: const Duration(milliseconds: 180),
        flashDuration: const Duration(milliseconds: 80),
        reducedMotionOverride: widget.reducedMotionOverride,
      );
    }
    if (!_ring1Fired && t >= 0.3) {
      _ring1Fired = true;
    }
    if (!_ring2Fired && t >= 0.42) {
      _ring2Fired = true;
    }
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
    _ctrl.removeListener(_onTick);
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
          final isReduced = AnimationUtils.reducedMotion(
            context,
            userOverride: widget.reducedMotionOverride,
          );
          // vignette 透明度：0..0.2 渐入到 0.55，之后维持
          final vignetteAlpha = isReduced
              ? 0.55
              : (t < 0.2
                  ? Curves.easeOut.transform(t / 0.2) * 0.55
                  : 0.55);
          return Stack(
            fit: StackFit.expand,
            children: [
              // 1) 暗色晕染
              Positioned.fill(
                child: IgnorePointer(
                  child: ColoredBox(
                    color: Colors.black.withValues(alpha: vignetteAlpha),
                  ),
                ),
              ),
              // 2) 中心 GlowOrb（呼吸光球）
              Positioned.fill(
                child: IgnorePointer(
                  child: Center(
                    child: GlowOrb(
                      size: 240,
                      color: widget.color,
                      minScale: 0.9,
                      maxScale: 1.05,
                      enabled: !isReduced,
                      reducedMotionOverride: widget.reducedMotionOverride,
                    ),
                  ),
                ),
              ),
              // 3) 同心 PulseRing（错开启动）
              if (_ring1Fired && !isReduced)
                Positioned.fill(
                  child: IgnorePointer(
                    child: Center(
                      child: PulseRing(
                        size: 320,
                        color: widget.color,
                        ringCount: 1,
                        strokeWidth: 3,
                        maxRadiusFraction: 0.95,
                        duration: const Duration(milliseconds: 700),
                      ),
                    ),
                  ),
                ),
              if (_ring2Fired && !isReduced)
                Positioned.fill(
                  child: IgnorePointer(
                    child: Center(
                      child: PulseRing(
                        size: 320,
                        color: widget.color,
                        ringCount: 1,
                        strokeWidth: 2,
                        maxRadiusFraction: 0.95,
                        duration: const Duration(milliseconds: 900),
                      ),
                    ),
                  ),
                ),
              // 4) 粒子爆发（0.3..0.85 持续刷新 burst）
              if (t >= 0.3 && t <= 0.85 && !isReduced)
                Positioned.fill(
                  child: IgnorePointer(
                    child: ParticleField(
                      key: ValueKey('levelup_burst_$t'),
                      count: 60,
                      mode: ParticleMode.burst,
                      color: widget.color,
                      shape: ParticleShape.sparkle,
                      sizeRange: const Size(2, 6),
                      lifetime: const Duration(milliseconds: 900),
                      maxParticles: 100,
                    ),
                  ),
                ),
              // 5) 数字 + 标题
              Positioned.fill(
                child: IgnorePointer(
                  child: Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Transform.scale(
                          scale: _numberScale.value,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                widget.title,
                                style: TextStyle(
                                  color: widget.color,
                                  fontSize: 18,
                                  letterSpacing: 8,
                                  fontWeight: FontWeight.w600,
                                  shadows: const [
                                    Shadow(
                                      blurRadius: 12,
                                      color: Colors.black54,
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 12),
                              CounterText(
                                from: widget.from,
                                to: widget.to,
                                duration: const Duration(milliseconds: 950),
                                suffix: ' 级',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 72,
                                  fontWeight: FontWeight.w900,
                                  height: 1.0,
                                  shadows: [
                                    Shadow(
                                      blurRadius: 18,
                                      color: widget.color
                                          .withValues(alpha: 0.85),
                                    ),
                                  ],
                                ),
                                reducedMotionOverride:
                                    widget.reducedMotionOverride,
                              ),
                            ],
                          ),
                        ),
                        if (widget.subtitle != null) ...[
                          const SizedBox(height: 16),
                          _Subtitle(
                            subtitle: widget.subtitle!,
                            t: t,
                            color: widget.color,
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

/// 副标题：0.45..0.85 fade in + 上移。
class _Subtitle extends StatelessWidget {
  const _Subtitle({
    required this.subtitle,
    required this.t,
    required this.color,
  });
  final String subtitle;
  final double t;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final appear = ((t - 0.45) / 0.4).clamp(0.0, 1.0);
    final eased = Curves.easeOutCubic.transform(appear);
    final lift = (1 - eased) * 16;

    return Opacity(
      opacity: eased,
      child: Transform.translate(
        offset: Offset(0, lift),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 8),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.08),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: color.withValues(alpha: 0.4),
              width: 1,
            ),
          ),
          child: Text(
            subtitle,
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.92),
              fontSize: 14,
              letterSpacing: 2,
            ),
          ),
        ),
      ),
    );
  }
}

/// 自定义 spring 曲线：模拟 1.0 → 1.18 → 0.95 → 1.05 → 1.0 衰减震荡。
class _SpringCurve extends Curve {
  const _SpringCurve();
  @override
  double transformInternal(double t) {
    // 衰减震荡 + 末端回归 1.0
    final base = 1 - (1 - t);
    final swing = math.exp(-4 * t) * math.sin(t * math.pi * 4) * 0.18;
    return base + swing;
  }
}