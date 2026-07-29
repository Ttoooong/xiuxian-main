import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../animation_utils.dart';

/// 冲击波环 —— 从中心向外扩散的同心圆（永续循环）。
///
/// 视觉用途：按钮 focus / 任务完成 / 持续脉冲徽章等"活物"场景。
/// 与 [`triggerShockwave`] 配合：环用于装饰持续节奏，一次性震动用于强调冲击。
///
/// 性能：单一 controller + 一次 CustomPaint。
class Shockwave extends StatefulWidget {
  const Shockwave({
    super.key,
    this.size = 120,
    this.color = const Color(0xFFFFB74D),
    this.ringCount = 3,
    this.period = const Duration(milliseconds: 1500),
    this.strokeWidth = 2.0,
    this.enabled = true,
    this.reducedMotionOverride,
  });

  final double size;
  final Color color;
  final int ringCount;

  /// 一个完整扩散周期。
  final Duration period;

  /// 每环描边宽度（逻辑像素）。
  final double strokeWidth;

  final bool enabled;
  final bool? reducedMotionOverride;

  @override
  State<Shockwave> createState() => _ShockwaveState();
}

class _ShockwaveState extends State<Shockwave>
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
  void didUpdateWidget(Shockwave old) {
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
            return CustomPaint(
              painter: _ShockwavePainter(
                t: _ctrl.value,
                ringCount: widget.ringCount,
                color: widget.color,
                strokeWidth: widget.strokeWidth,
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

class _ShockwavePainter extends CustomPainter {
  _ShockwavePainter({
    required this.t,
    required this.ringCount,
    required this.color,
    required this.strokeWidth,
    required this.brightness,
  });

  final double t;
  final int ringCount;
  final Color color;
  final double strokeWidth;
  final Brightness brightness;

  Color _lift(Color c) {
    if (brightness == Brightness.light) return c;
    final hsl = HSLColor.fromColor(c);
    return hsl.withLightness((hsl.lightness + 0.12).clamp(0.0, 1.0)).toColor();
  }

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final maxR = math.min(size.width, size.height) / 2;
    final p = _lift(color);

    for (var i = 0; i < ringCount; i++) {
      // 每个 ring 起点错开 1/ringCount，扩散完一个周期
      final phase = (t + i / ringCount) % 1.0;
      final radius = maxR * phase;
      final alpha = (1 - phase).clamp(0.0, 1.0) * 0.6;
      canvas.drawCircle(
        c,
        radius,
        Paint()
          ..color = p.withValues(alpha: alpha)
          ..style = PaintingStyle.stroke
          ..strokeWidth = strokeWidth * (1 - phase * 0.5),
      );
    }
  }

  @override
  bool shouldRepaint(covariant _ShockwavePainter old) =>
      old.t != t ||
      old.ringCount != ringCount ||
      old.color != color ||
      old.strokeWidth != strokeWidth ||
      old.brightness != brightness;
}

// ---------------------------------------------------------------------------
// 一次性震动 + 白闪触发器
// ---------------------------------------------------------------------------

/// 触发一次全屏震动 + 可选白闪。常用于"升级成功 / 突破 / 暴击"等高光时刻。
///
/// 行为：
/// - [shakeDuration] 内对全屏内容做 sin 抖动，强度由 [intensity] 缩放。
/// - 前 [flashDuration] 叠一层白屏（0 → 0.3 → 0 alpha）。
/// - 完成后 [onComplete] 触发，自动 `Navigator.pop`。
///
/// 不阻塞调用方业务：返回值是 Future<void>，调用方 `await` 后继续走流程。
Future<void> triggerShockwave(
  BuildContext context, {
  double intensity = 1.0,
  Duration shakeDuration = const Duration(milliseconds: 200),
  Duration flashDuration = const Duration(milliseconds: 80),
  bool whiteFlash = true,
  VoidCallback? onComplete,
  bool? reducedMotionOverride,
}) {
  return Navigator.of(context, rootNavigator: true).push(
    PageRouteBuilder(
      opaque: false,
      barrierColor: Colors.transparent,
      barrierDismissible: false,
      pageBuilder: (_, __, ___) => _ShockwaveOverlay(
        intensity: intensity,
        shakeDuration: shakeDuration,
        flashDuration: flashDuration,
        whiteFlash: whiteFlash,
        onComplete: onComplete,
        reducedMotionOverride: reducedMotionOverride,
      ),
      transitionDuration: Duration.zero,
    ),
  );
}

class _ShockwaveOverlay extends StatefulWidget {
  const _ShockwaveOverlay({
    required this.intensity,
    required this.shakeDuration,
    required this.flashDuration,
    required this.whiteFlash,
    this.onComplete,
    this.reducedMotionOverride,
  });

  final double intensity;
  final Duration shakeDuration;
  final Duration flashDuration;
  final bool whiteFlash;
  final VoidCallback? onComplete;
  final bool? reducedMotionOverride;

  @override
  State<_ShockwaveOverlay> createState() => _ShockwaveOverlayState();
}

class _ShockwaveOverlayState extends State<_ShockwaveOverlay>
    with SingleTickerProviderStateMixin {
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
          widget.shakeDuration,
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
        // 微延迟再 pop，让最后一帧的"已静止"画面短暂停留
        Future.delayed(const Duration(milliseconds: 30), () {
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
          final shake = widget.intensity * (1 - t); // 衰减
          final dx = math.sin(t * math.pi * 16) * 8 * shake;
          final dy = math.cos(t * math.pi * 12) * 6 * shake;
          return Stack(
            fit: StackFit.expand,
            children: [
              Transform.translate(
                offset: Offset(dx, dy),
                child: const SizedBox.shrink(),
              ),
              if (widget.whiteFlash)
                Positioned.fill(
                  child: IgnorePointer(
                    child: _FlashLayer(
                      t: t,
                      flashDuration: widget.flashDuration,
                      shakeDuration: widget.shakeDuration,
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

/// 白闪：在 shakeDuration 前 [flashDuration] 内做 0 → 0.3 → 0 alpha。
class _FlashLayer extends StatelessWidget {
  const _FlashLayer({
    required this.t,
    required this.flashDuration,
    required this.shakeDuration,
  });
  final double t;
  final Duration flashDuration;
  final Duration shakeDuration;

  @override
  Widget build(BuildContext context) {
    final flashRatio = (shakeDuration.inMicroseconds == 0)
        ? 1.0
        : (flashDuration.inMicroseconds / shakeDuration.inMicroseconds)
            .clamp(0.0, 1.0);
    if (t >= flashRatio) return const SizedBox.shrink();
    final local = t / flashRatio;
    final alpha = (1 - (2 * local - 1).abs()) * 0.3;
    return ColoredBox(color: Colors.white.withValues(alpha: alpha));
  }
}