import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';
import '../animation_utils.dart';
import '../primitives/particle_field.dart';

/// 每日签到连击特效 —— 数字弹跳 + 周围粒子 + 文字 fade up。
///
/// 时长 1000ms：0..0.55 数字 spring 弹跳，0.55..1.0 收尾淡出。
/// 完成后 [onComplete] + 自动 `Navigator.pop`。
Future<void> showCheckinStreak(
  BuildContext context, {
  required int days,
  VoidCallback? onComplete,
  bool? reducedMotionOverride,
}) {
  return Navigator.of(context, rootNavigator: true).push(
    PageRouteBuilder(
      opaque: false,
      barrierColor: Colors.transparent,
      barrierDismissible: false,
      pageBuilder: (_, __, ___) => _CheckinStreakOverlay(
        days: days,
        onComplete: onComplete,
        reducedMotionOverride: reducedMotionOverride,
      ),
      transitionDuration: const Duration(milliseconds: 100),
    ),
  );
}

class _CheckinStreakOverlay extends StatefulWidget {
  const _CheckinStreakOverlay({
    required this.days,
    this.onComplete,
    this.reducedMotionOverride,
  });

  final int days;
  final VoidCallback? onComplete;
  final bool? reducedMotionOverride;

  @override
  State<_CheckinStreakOverlay> createState() => _CheckinStreakOverlayState();
}

class _CheckinStreakOverlayState extends State<_CheckinStreakOverlay>
    with SingleTickerProviderStateMixin {
  static const Duration _total = Duration(milliseconds: 1000);

  late final AnimationController _ctrl;
  late final Animation<double> _spring;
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
    // Spring bounce curve: 模拟 overshoot
    _spring = Tween<double>(begin: 0.3, end: 1.0).animate(
      CurvedAnimation(
        parent: _ctrl,
        curve: const _SpringCurve(),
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
        // 不延迟，让用户能继续操作
        Navigator.of(context).pop();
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
          final scale = _spring.value;
          // 数字从 0..0.55 时放大入场 + 轻微抖动
          return Stack(
            fit: StackFit.expand,
            children: [
              if (t < 0.7)
                Positioned.fill(
                  child: IgnorePointer(
                    child: ParticleField(
                      key: ValueKey('checkin_burst_$t'),
                      count: 30,
                      mode: ParticleMode.burst,
                      color: AppTheme.trueQiColor,
                      shape: ParticleShape.sparkle,
                      sizeRange: const Size(2, 6),
                      lifetime: const Duration(milliseconds: 700),
                      maxParticles: 60,
                    ),
                  ),
                ),
              Positioned.fill(
                child: IgnorePointer(
                  child: Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Transform.scale(
                          scale: scale,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 36,
                              vertical: 24,
                            ),
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                colors: [
                                  AppTheme.trueQiColor,
                                  AppTheme.trueQiColor.withValues(alpha: 0.7),
                                ],
                              ),
                              borderRadius: BorderRadius.circular(24),
                              boxShadow: [
                                BoxShadow(
                                  color: AppTheme.trueQiColor
                                      .withValues(alpha: 0.5),
                                  blurRadius: 24,
                                  spreadRadius: 2,
                                ),
                              ],
                            ),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  '${widget.days}',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 56,
                                    fontWeight: FontWeight.w900,
                                    height: 1.0,
                                    shadows: [
                                      Shadow(
                                        blurRadius: 12,
                                        color: Colors.black38,
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  '连续签到 · 天',
                                  style: TextStyle(
                                    color: Colors.white.withValues(alpha: 0.9),
                                    fontSize: 14,
                                    letterSpacing: 4,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        Opacity(
                          opacity: Curves.easeOutCubic
                              .transform(((t - 0.55) / 0.3).clamp(0.0, 1.0)),
                          child: Text(
                            '+ ${_reward(widget.days)}',
                            style: TextStyle(
                              color: AppTheme.trueQiColor,
                              fontSize: 16,
                              fontWeight: FontWeight.w600,
                              letterSpacing: 1,
                              shadows: const [
                                Shadow(
                                  blurRadius: 8,
                                  color: Colors.black54,
                                ),
                              ],
                            ),
                          ),
                        ),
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

  String _reward(int days) {
    // 简单公式：每天 10 copper，+5 累加，封顶 100
    final r = math.min(10 + (days - 1) * 5, 100);
    return '$r 铜钱';
  }
}

/// 自定义 spring 曲线：模拟 1.0 → 1.15 → 0.95 → 1.05 → 1.0 衰减震荡。
class _SpringCurve extends Curve {
  const _SpringCurve();
  @override
  double transformInternal(double t) {
    // damped sine overshoot
    return 1 - (math.exp(-3 * t) * math.cos(t * math.pi * 4)).abs() * (1 - t);
  }
}