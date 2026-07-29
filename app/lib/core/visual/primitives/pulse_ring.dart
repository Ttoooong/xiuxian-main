import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../animation_utils.dart';

/// 一次性扩散光环 —— 从中心向外扩张的同心环（**单次**播放）。
///
/// 视觉用途：技能命中反馈、按钮点击确认、获得物品 / 解锁层级的"嗡"一声。
///
/// 与 [Shockwave] 的差异：
/// * [Shockwave] 是**永续循环**，适合"活物"节奏徽章。
/// * [PulseRing] 是**一次性**，触发即走完一个生命周期，可通过 [onComplete] 回调通知。
///
/// 性能：单一 controller + 一次 CustomPaint；适合嵌入大量列表项。
class PulseRing extends StatefulWidget {
  const PulseRing({
    super.key,
    this.size = 96,
    this.color = const Color(0xFFFFB74D),
    this.ringCount = 1,
    this.duration = const Duration(milliseconds: 600),
    this.maxRadiusFraction = 0.95,
    this.strokeWidth = 2.5,
    this.curve = Curves.easeOutCubic,
    this.autoplay = true,
    this.onComplete,
    this.controller,
    this.reducedMotionOverride,
  });

  /// 画布边长（逻辑像素）。光环最大半径不会超过此值的一半。
  final double size;
  final Color color;

  /// 一次扩散包含几层环。`>1` 时各层错开 80ms 形成"涟漪"。
  final int ringCount;

  /// 一个环从 0 扩张到 [maxRadiusFraction] 的时长（毫秒）。
  final Duration duration;

  /// 环最大半径占 [size] 半径的比例（0..1）。
  final double maxRadiusFraction;

  /// 环描边宽度（逻辑像素）。
  final double strokeWidth;

  final Curve curve;

  /// 是否在 mount 时自动播放。
  final bool autoplay;

  /// 播放完一次后回调。reduce-motion 下也会触发。
  final VoidCallback? onComplete;

  /// 手动控制播放 / 重播。若提供则 [autoplay] 被忽略。
  final PulseRingController? controller;

  final bool? reducedMotionOverride;

  @override
  State<PulseRing> createState() => _PulseRingState();
}

class _PulseRingState extends State<PulseRing>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  bool _completed = false;

  @override
  void initState() {
    super.initState();
    final reduced = AnimationUtils.reducedMotion(
      context,
      userOverride: widget.reducedMotionOverride,
    );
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
    _ctrl.addStatusListener(_onStatus);
    widget.controller?._attach(_play);
    if (widget.autoplay) _play();
    if (reduced) {
      // 缩短模式：直接停在末态
      _ctrl.value = 1.0;
    }
  }

  @override
  void didUpdateWidget(PulseRing old) {
    super.didUpdateWidget(old);
    if (old.controller != widget.controller) {
      old.controller?._detach();
      widget.controller?._attach(_play);
    }
  }

  void _play() {
    if (!mounted) return;
    _completed = false;
    _ctrl.forward(from: 0);
  }

  void _onStatus(AnimationStatus s) {
    if (s == AnimationStatus.completed && !_completed) {
      _completed = true;
      widget.onComplete?.call();
    }
  }

  @override
  void dispose() {
    widget.controller?._detach();
    _ctrl.removeStatusListener(_onStatus);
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
          builder: (context, _) {
            return CustomPaint(
              painter: _PulseRingPainter(
                t: _ctrl.value,
                ringCount: widget.ringCount,
                maxRadiusFraction: widget.maxRadiusFraction,
                strokeWidth: widget.strokeWidth,
                color: widget.color,
                curve: widget.curve,
                brightness: Theme.of(context).brightness,
              ),
              size: Size.square(widget.size),
            );
          },
        ),
      ),
    );
  }
}

/// 手动控制 PulseRing 播放（用于重播 / 链式触发场景）。
class PulseRingController {
  VoidCallback? _onPlay;
  void _attach(VoidCallback onPlay) => _onPlay = onPlay;
  void _detach() => _onPlay = null;

  /// 重播一次；若 widget 已 dispose 则 no-op。
  void replay() => _onPlay?.call();
}

class _PulseRingPainter extends CustomPainter {
  _PulseRingPainter({
    required this.t,
    required this.ringCount,
    required this.maxRadiusFraction,
    required this.strokeWidth,
    required this.color,
    required this.curve,
    required this.brightness,
  });

  final double t;
  final int ringCount;
  final double maxRadiusFraction;
  final double strokeWidth;
  final Color color;
  final Curve curve;
  final Brightness brightness;

  Color _lift(Color c) {
    if (brightness == Brightness.light) return c;
    final hsl = HSLColor.fromColor(c);
    return hsl.withLightness((hsl.lightness + 0.12).clamp(0.0, 1.0)).toColor();
  }

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final maxR = math.min(size.width, size.height) / 2 * maxRadiusFraction;
    final p = _lift(color);

    for (var i = 0; i < ringCount; i++) {
      // 每层错开 1/ringCount，但都跑完整曲线
      final phase = ((t - i * 0.12) / (1 - (ringCount - 1) * 0.12)).clamp(0.0, 1.0);
      if (phase <= 0) continue;
      final eased = curve.transform(phase);
      final radius = maxR * eased;
      final alpha = (1 - eased) * 0.85;
      canvas.drawCircle(
        c,
        radius,
        Paint()
          ..color = p.withValues(alpha: alpha)
          ..style = PaintingStyle.stroke
          ..strokeWidth = strokeWidth * (1 - eased * 0.5)
          ..strokeCap = StrokeCap.round,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _PulseRingPainter old) =>
      old.t != t ||
      old.ringCount != ringCount ||
      old.maxRadiusFraction != maxRadiusFraction ||
      old.strokeWidth != strokeWidth ||
      old.color != color ||
      old.curve != curve ||
      old.brightness != brightness;
}