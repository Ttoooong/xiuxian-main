import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../animation_utils.dart';

/// 斜向光带扫过：一条高光带沿对角线从一侧滑到另一侧，循环往复。
///
/// 视觉用途：卡片 hover / VIP 横幅 / 成就解锁的"扫光"高光。
/// 实现：[ShaderMask] + 横向 [LinearGradient] + `alignment` 在 -1..1 之间循环。
///
/// 性能：单一 controller + 一次 ShaderMask 重建。无需 RepaintBoundary 隔离
/// （shadermask 自身已是 GPU 合成层）。
class LightSweep extends StatefulWidget {
  const LightSweep({
    super.key,
    required this.child,
    this.duration = const Duration(milliseconds: 1500),
    this.color = Colors.white,
    this.intensity = 0.55,
    this.angle = math.pi / 4,
    this.repeat = true,
    this.enabled = true,
    this.reducedMotionOverride,
  });

  /// 被扫光的子 widget。光带叠加在子 widget 之上，不影响布局。
  final Widget child;

  /// 单次扫光时长（一个来回）。
  final Duration duration;

  /// 光带颜色（默认白色）。
  final Color color;

  /// 光带峰值 alpha（0..1）。
  final double intensity;

  /// 扫光方向（弧度）。默认 π/4（左下→右上）。
  final double angle;

  /// true = 永续循环；false = 仅播一次。
  final bool repeat;

  final bool enabled;
  final bool? reducedMotionOverride;

  @override
  State<LightSweep> createState() => _LightSweepState();
}

class _LightSweepState extends State<LightSweep>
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
          widget.duration,
          userOverride: widget.reducedMotionOverride,
        ),
      ),
    );
    _maybeRun();
  }

  void _maybeRun() {
    final reduce = AnimationUtils.reducedMotion(
      context,
      userOverride: widget.reducedMotionOverride,
    );
    if (widget.enabled && !reduce) {
      if (widget.repeat) {
        _ctrl.repeat();
      } else {
        _ctrl.forward();
      }
    }
  }

  @override
  void didUpdateWidget(LightSweep old) {
    super.didUpdateWidget(old);
    if (old.enabled != widget.enabled || old.repeat != widget.repeat) {
      _ctrl.stop();
      _maybeRun();
    }
  }

  @override
  void dispose() {
    AnimationPool.disposeAll(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _ctrl,
      builder: (context, _) {
        // alignment.x: -1.5 .. 1.5（光带从画外左侧滑到画外右侧）
        final t = _ctrl.value;
        final dx = -1.5 + t * 3.0;
        final dy = dx * math.tan(widget.angle);
        return ShaderMask(
          shaderCallback: (rect) {
            return LinearGradient(
              begin: Alignment(dx - 0.3, dy - 0.3),
              end: Alignment(dx + 0.3, dy + 0.3),
              colors: [
                widget.color.withValues(alpha: 0.0),
                widget.color.withValues(alpha: widget.intensity),
                widget.color.withValues(alpha: 0.0),
              ],
              stops: const [0.4, 0.5, 0.6],
            ).createShader(rect);
          },
          blendMode: BlendMode.srcATop,
          child: widget.child,
        );
      },
    );
  }
}