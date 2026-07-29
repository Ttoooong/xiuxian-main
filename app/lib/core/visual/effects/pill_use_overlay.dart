import 'package:flutter/material.dart';

import '../animation_utils.dart';
import '../pill_icon_widget.dart';
import '../primitives/particle_field.dart';

/// 丹药服用全屏特效 —— aura 升起 + 丹药溶解 + 文字淡入。
///
/// 三阶段：
///   * 0..0.4s   aura 从 pill 周围扩散（0 → 1.5x scale）
///   * 0.4..1.0s pill 溶解为粒子（同时 aura 渐隐）
///   * 0.6..1.5s 文字 "效果生效" fade up
///
/// 完成后 [onComplete] + 自动 `Navigator.pop`（200ms 延迟保留末帧）。
Future<void> showPillUse(
  BuildContext context, {
  required String pillName,
  required String effectDescription,
  VoidCallback? onComplete,
  bool? reducedMotionOverride,
}) {
  return Navigator.of(context, rootNavigator: true).push(
    PageRouteBuilder(
      opaque: false,
      barrierColor: Colors.transparent,
      barrierDismissible: false,
      pageBuilder: (_, __, ___) => _PillUseOverlay(
        pillName: pillName,
        effectDescription: effectDescription,
        onComplete: onComplete,
        reducedMotionOverride: reducedMotionOverride,
      ),
      transitionDuration: const Duration(milliseconds: 150),
    ),
  );
}

class _PillUseOverlay extends StatefulWidget {
  const _PillUseOverlay({
    required this.pillName,
    required this.effectDescription,
    this.onComplete,
    this.reducedMotionOverride,
  });

  final String pillName;
  final String effectDescription;
  final VoidCallback? onComplete;
  final bool? reducedMotionOverride;

  @override
  State<_PillUseOverlay> createState() => _PillUseOverlayState();
}

class _PillUseOverlayState extends State<_PillUseOverlay>
    with SingleTickerProviderStateMixin {
  static const Duration _total = Duration(milliseconds: 1500);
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
              _AuraLayer(t: t),
              _PillLayer(t: t),
              if (t >= 0.4 && t <= 0.95)
                Positioned.fill(
                  child: IgnorePointer(
                    child: _DissolveLayer(t: t),
                  ),
                ),
              _TextLayer(
                pillName: widget.pillName,
                effectDescription: widget.effectDescription,
                t: t,
              ),
            ],
          );
        },
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Aura：径向光晕 0..1.5x scale，0..0.7 内增长，之后渐隐
// ---------------------------------------------------------------------------

class _AuraLayer extends StatelessWidget {
  const _AuraLayer({required this.t});
  final double t;

  @override
  Widget build(BuildContext context) {
    final growT = (t / 0.55).clamp(0.0, 1.0);
    final fadeT = ((t - 0.55) / 0.35).clamp(0.0, 1.0);
    final scale = 0.4 + Curves.easeOutCubic.transform(growT) * 1.2;
    final opacity = (1 - fadeT).clamp(0.0, 1.0);
    return Positioned.fill(
      child: IgnorePointer(
        child: Center(
          child: Opacity(
            opacity: opacity,
            child: Transform.scale(
              scale: scale,
              child: Container(
                width: 200,
                height: 200,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      Colors.white.withValues(alpha: 0.7),
                      Colors.white.withValues(alpha: 0.0),
                    ],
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

// ---------------------------------------------------------------------------
// 中央 pill：fade in (0..0.4)，溶解渐隐 (0.4..1.0)
// ---------------------------------------------------------------------------

class _PillLayer extends StatelessWidget {
  const _PillLayer({required this.t});
  final double t;

  @override
  Widget build(BuildContext context) {
    final fadeIn = (t / 0.35).clamp(0.0, 1.0);
    final dissolveT = ((t - 0.4) / 0.55).clamp(0.0, 1.0);
    final scale = 1.0 - dissolveT * 0.4;
    final opacity = fadeIn * (1 - dissolveT).clamp(0.0, 1.0);
    return Positioned.fill(
      child: IgnorePointer(
        child: Center(
          child: Opacity(
            opacity: opacity,
            child: Transform.scale(
              scale: scale,
              child: PillIconWidget(
                effectType: 'qi_double',
                level: 5,
                size: 120,
                enabled: false, // 我们只用它的初始帧，不让动画 controller 跑
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 溶解粒子
// ---------------------------------------------------------------------------

class _DissolveLayer extends StatelessWidget {
  const _DissolveLayer({required this.t});
  final double t;

  @override
  Widget build(BuildContext context) {
    final phase = ((t - 0.4) / 0.55).clamp(0.0, 1.0);
    final count = (40 + 30 * phase).round();
    return ParticleField(
      key: ValueKey('pill_dissolve_$t'),
      count: count,
      mode: ParticleMode.stream,
      color: Colors.white,
      shape: ParticleShape.sparkle,
      sizeRange: const Size(2, 5),
      lifetime: const Duration(milliseconds: 600),
      maxParticles: 100,
    );
  }
}

// ---------------------------------------------------------------------------
// 文字层
// ---------------------------------------------------------------------------

class _TextLayer extends StatelessWidget {
  const _TextLayer({
    required this.pillName,
    required this.effectDescription,
    required this.t,
  });
  final String pillName;
  final String effectDescription;
  final double t;

  @override
  Widget build(BuildContext context) {
    final appear = ((t - 0.6) / 0.3).clamp(0.0, 1.0);
    final eased = Curves.easeOutCubic.transform(appear);
    final opacity = eased;
    final lift = (1 - eased) * 16;

    return Positioned(
      left: 0,
      right: 0,
      bottom: 100 + lift,
      child: IgnorePointer(
        child: Center(
          child: Opacity(
            opacity: opacity,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  pillName,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 24,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 4,
                    shadows: [
                      Shadow(blurRadius: 16, color: Colors.black54),
                    ],
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  effectDescription,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: Colors.white70,
                    fontSize: 13,
                    letterSpacing: 1,
                    shadows: [
                      Shadow(blurRadius: 8, color: Colors.black54),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}