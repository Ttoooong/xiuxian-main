import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';
import '../achievement_icon_widget.dart';
import '../animation_utils.dart';
import '../primitives/particle_field.dart';
import '../primitives/shockwave.dart';

/// 成就解锁全屏特效 —— 勋章从屏幕顶部掉落 + 弹跳 + 闪光 + 标题淡入。
///
/// 阶段：
///   * 0..0.45s   勋章从屏幕上方自由落体（旋转下落 + 缩放 0.6→1）
///   * 0.45..0.7s 触底弹跳 2 次（衰减）
///   * 0.5..0.65s 屏幕中心闪光 + 全屏粒子爆发
///   * 0.55..1.0s 标题（成就名 + "成就解锁"）淡入
///
/// 完成后 [onComplete] + 自动 `Navigator.pop`（200ms 延迟保留末帧）。
Future<void> showAchievementUnlock(
  BuildContext context, {
  required String achievementName,
  String category = 'star',
  VoidCallback? onComplete,
  bool? reducedMotionOverride,
}) {
  return Navigator.of(context, rootNavigator: true).push(
    PageRouteBuilder(
      opaque: false,
      barrierColor: Colors.transparent,
      barrierDismissible: false,
      pageBuilder: (_, __, ___) => _AchievementUnlockOverlay(
        achievementName: achievementName,
        category: category,
        onComplete: onComplete,
        reducedMotionOverride: reducedMotionOverride,
      ),
      transitionDuration: const Duration(milliseconds: 100),
    ),
  );
}

class _AchievementUnlockOverlay extends StatefulWidget {
  const _AchievementUnlockOverlay({
    required this.achievementName,
    required this.category,
    this.onComplete,
    this.reducedMotionOverride,
  });

  final String achievementName;
  final String category;
  final VoidCallback? onComplete;
  final bool? reducedMotionOverride;

  @override
  State<_AchievementUnlockOverlay> createState() =>
      _AchievementUnlockOverlayState();
}

class _AchievementUnlockOverlayState extends State<_AchievementUnlockOverlay>
    with SingleTickerProviderStateMixin {
  static const Duration _total = Duration(milliseconds: 1800);
  static const Duration _popDelay = Duration(milliseconds: 200);

  late final AnimationController _ctrl;
  bool _completed = false;
  bool _shockFired = false;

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
    _ctrl.addListener(_onTick);
    _ctrl.forward();
  }

  void _onTick() {
    // 在 t=0.55 触发一次震动 + 闪光
    if (!_shockFired && _ctrl.value >= 0.55 && _ctrl.value < 0.6) {
      _shockFired = true;
      triggerShockwave(
        context,
        intensity: 0.6,
        whiteFlash: true,
        shakeDuration: const Duration(milliseconds: 220),
        flashDuration: const Duration(milliseconds: 100),
        reducedMotionOverride: widget.reducedMotionOverride,
      );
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
          return Stack(
            fit: StackFit.expand,
            children: [
              _FallingMedalLayer(t: t, category: widget.category),
              if (t >= 0.5 && t <= 0.85)
                Positioned.fill(
                  child: IgnorePointer(
                    child: ParticleField(
                      key: ValueKey('achievement_burst_$t'),
                      count: 80,
                      mode: ParticleMode.burst,
                      color: AppTheme.trueQiColor,
                      shape: ParticleShape.sparkle,
                      sizeRange: const Size(3, 8),
                      lifetime: const Duration(milliseconds: 1000),
                      maxParticles: 120,
                    ),
                  ),
                ),
              _TitleLayer(name: widget.achievementName, t: t),
            ],
          );
        },
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 勋章掉落层
// ---------------------------------------------------------------------------

class _FallingMedalLayer extends StatelessWidget {
  const _FallingMedalLayer({required this.t, required this.category});
  final double t;
  final String category;

  @override
  Widget build(BuildContext context) {
    // 阶段 1：自由落体（0..0.45）—— 用 easeIn 模拟重力
    // 阶段 2：弹跳（0.45..0.7）—— 衰减 sin
    final fallT = (t / 0.45).clamp(0.0, 1.0);
    final bounceT = ((t - 0.45) / 0.25).clamp(0.0, 1.0);
    final settleT = ((t - 0.7) / 0.3).clamp(0.0, 1.0);

    final screenH = MediaQuery.of(context).size.height;
    final groundY = screenH * 0.5;
    final startY = -120.0;

    double y;
    if (t < 0.45) {
      // easeIn 自由落体
      final eased = Curves.easeIn.transform(fallT);
      y = startY + (groundY - startY) * eased;
    } else if (t < 0.7) {
      // 弹跳：sin 衰减
      final amp = (1 - bounceT) * 40;
      final period = 6;
      y = groundY + math.sin(bounceT * math.pi * period) * amp;
    } else {
      y = groundY;
      // 微震动
      if (settleT < 1) {
        y += math.sin(settleT * math.pi * 20) * 2 * (1 - settleT);
      }
    }

    // 旋转：落地前持续转，落地后回正
    final rotation = t < 0.45
        ? fallT * math.pi * 2
        : math.pi * 2 + (1 - bounceT.clamp(0.0, 1.0)) * math.sin(bounceT * math.pi * 4) * 0.3;

    // 缩放：0.6 → 1.0
    final scale = t < 0.45
        ? 0.6 + fallT * 0.4
        : 1.0 + math.sin(bounceT * math.pi * 4) * 0.05 * (1 - bounceT);

    return Positioned(
      left: 0,
      right: 0,
      top: y - 60,
      child: IgnorePointer(
        child: Center(
          child: Transform.rotate(
            angle: rotation,
            child: Transform.scale(
              scale: scale,
              child: AchievementIconWidget(
                category: category,
                unlocked: true,
                size: 120,
                enabled: false,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 标题层
// ---------------------------------------------------------------------------

class _TitleLayer extends StatelessWidget {
  const _TitleLayer({required this.name, required this.t});
  final String name;
  final double t;

  @override
  Widget build(BuildContext context) {
    final appear = ((t - 0.55) / 0.35).clamp(0.0, 1.0);
    final eased = Curves.easeOutCubic.transform(appear);
    final lift = (1 - eased) * 24;

    return Positioned(
      left: 0,
      right: 0,
      top: MediaQuery.of(context).size.height * 0.5 + 100,
      child: IgnorePointer(
        child: Center(
          child: Opacity(
            opacity: eased,
            child: Transform.translate(
              offset: Offset(0, lift),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    name,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 26,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 2,
                      shadows: [
                        Shadow(
                          blurRadius: 20,
                          color: Color(0xCCFFB74D),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '成就解锁',
                    style: TextStyle(
                      color: AppTheme.trueQiColor.withValues(alpha: 0.9),
                      fontSize: 13,
                      letterSpacing: 6,
                      shadows: const [
                        Shadow(blurRadius: 8, color: Colors.black54),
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