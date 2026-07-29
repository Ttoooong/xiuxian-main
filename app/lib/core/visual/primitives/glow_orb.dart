import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../animation_utils.dart';

/// 呼吸光球 —— 径向光晕 + 缩放呼吸（默认 1.0 ↔ 1.08，2s 循环）。
///
/// 视觉用途：成就/奖励高光、按钮 focus、loading 替代、avatar 背景光。
/// 可在中心叠任意 [child]（文本/图标/avatar）。
///
/// 性能：单一 controller + 一次 ShaderMask + 一次 Transform.scale。
class GlowOrb extends StatefulWidget {
  const GlowOrb({
    super.key,
    this.size = 120,
    this.color = const Color(0xFFFFB74D),
    this.period = const Duration(seconds: 2),
    this.minScale = 1.0,
    this.maxScale = 1.08,
    this.glowRadius = 0.7,
    this.child,
    this.enabled = true,
    this.reducedMotionOverride,
  });

  final double size;
  final Color color;
  final Duration period;
  final double minScale;
  final double maxScale;

  /// 光晕半径占 size 的比例（0..1）。0.7 表示光晕外延到 size 的 70%。
  final double glowRadius;

  final Widget? child;
  final bool enabled;
  final bool? reducedMotionOverride;

  @override
  State<GlowOrb> createState() => _GlowOrbState();
}

class _GlowOrbState extends State<GlowOrb>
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
  void didUpdateWidget(GlowOrb old) {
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
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: RepaintBoundary(
        child: AnimatedBuilder(
          animation: _ctrl,
          builder: (context, _) {
            final t = _ctrl.value;
            final pulse = (math.sin(t * 2 * math.pi) + 1) / 2;
            final scale = widget.minScale + (widget.maxScale - widget.minScale) * pulse;
            return Transform.scale(
              scale: scale,
              child: ShaderMask(
                shaderCallback: (rect) {
                  final center = Alignment.center;
                  return RadialGradient(
                    center: center,
                    radius: widget.glowRadius,
                    colors: [
                      widget.color.withValues(alpha: 0.55 + pulse * 0.25),
                      widget.color.withValues(alpha: 0.0),
                    ],
                    stops: const [0.0, 1.0],
                  ).createShader(rect);
                },
                blendMode: BlendMode.srcATop,
                child: Container(
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    color: Colors.white,
                  ),
                  child: widget.child == null
                      ? null
                      : Center(child: widget.child),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}