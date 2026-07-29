import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../animation_utils.dart';

/// 数字递增文本 —— 从 [from] 滚动到 [to]，落地时附带一次弹性放大。
///
/// 视觉用途：真气 / 步数 / 灵石余额等数字高亮、成就进度里程碑。
///
/// 设计要点：
/// * 单一 controller，整段动画靠它驱动（避免 controller pool 爆炸）。
/// * 滚动曲线使用 [Curves.easeOutCubic]（数字越接近目标越慢，体感"精细"）。
/// * 落地时叠一段 220ms 的 spring 缩放（1.0 → 1.15 → 1.0），让数字"撞"一下。
/// * 末尾可选 [suffix] / [prefix] 文字随 [showSuffixAt] 之后淡入。
/// * 完整尊重 `MediaQuery.disableAnimations` + `reducedMotionOverride`。
class CounterText extends StatefulWidget {
  const CounterText({
    super.key,
    required this.from,
    required this.to,
    this.duration = const Duration(milliseconds: 1100),
    this.curve = Curves.easeOutCubic,
    this.style,
    this.textAlign = TextAlign.center,
    this.prefix = '',
    this.suffix = '',
    this.showSuffixAt = 0.85,
    this.bounce = true,
    this.enabled = true,
    this.reducedMotionOverride,
  });

  /// 起始值（含）。
  final int from;

  /// 目标值（含）。
  final int to;

  /// 滚动 + 弹跳 总时长。
  final Duration duration;

  /// 数字滚动曲线。落地弹跳固定为 spring，不受此影响。
  final Curve curve;

  final TextStyle? style;
  final TextAlign textAlign;

  /// 例如 `'+'` / `'¥'`。与数字同色、同字号，渲染在数字左侧。
  final String prefix;

  /// 例如 `' 铜钱'` / `' 步'`。渲染在数字右侧；会在 [showSuffixAt] 之后淡入。
  final String suffix;

  /// 0..1 后缀开始淡入的时刻（占整个 controller 进度）。
  final double showSuffixAt;

  /// 是否启用落地弹跳。
  final bool bounce;

  final bool enabled;
  final bool? reducedMotionOverride;

  @override
  State<CounterText> createState() => _CounterTextState();
}

class _CounterTextState extends State<CounterText>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  late final Animation<double> _count;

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
    _count = Tween<double>(begin: widget.from.toDouble(), end: widget.to.toDouble())
        .animate(CurvedAnimation(parent: _ctrl, curve: widget.curve));
    if (widget.enabled && !reduced) {
      _ctrl.forward();
    } else if (reduced) {
      // 缩短模式：直接停在末态
      _ctrl.value = 1.0;
    }
  }

  @override
  void didUpdateWidget(CounterText old) {
    super.didUpdateWidget(old);
    if (old.from != widget.from || old.to != widget.to) {
      // 数值变化：重启动画
      _count = Tween<double>(
        begin: widget.from.toDouble(),
        end: widget.to.toDouble(),
      ).animate(CurvedAnimation(parent: _ctrl, curve: widget.curve));
      if (widget.enabled) _ctrl.forward(from: 0);
    }
    if (old.enabled != widget.enabled) {
      if (widget.enabled) {
        _ctrl.forward();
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
    return RepaintBoundary(
      child: AnimatedBuilder(
        animation: _ctrl,
        builder: (context, _) {
          final t = _ctrl.value;
          final value = _count.value;
          final shown = value.round();

          // 弹跳：最后 220ms 内做 1.0 → 1.15 → 1.0 衰减震荡
          final bounceT = widget.bounce ? ((t - 0.82) / 0.18).clamp(0.0, 1.0) : 0.0;
          final bounceScale = bounceT == 0
              ? 1.0
              : 1.0 + math.exp(-4 * bounceT) * math.sin(bounceT * math.pi * 3) * 0.15;

          // 后缀淡入
          final suffixT = ((t - widget.showSuffixAt) / (1 - widget.showSuffixAt))
              .clamp(0.0, 1.0);
          final suffixOpacity = Curves.easeOut.transform(suffixT);

          final style = widget.style ??
              const TextStyle(
                fontSize: 32,
                fontWeight: FontWeight.w700,
                color: Colors.white,
              );

          return Transform.scale(
            scale: bounceScale,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: _alignmentFor(widget.textAlign),
              children: [
                if (widget.prefix.isNotEmpty)
                  Text(widget.prefix, style: style),
                Text('$shown', style: style),
                if (widget.suffix.isNotEmpty)
                  Opacity(
                    opacity: suffixOpacity,
                    child: Text(widget.suffix, style: style),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }

  MainAxisAlignment _alignmentFor(TextAlign align) {
    switch (align) {
      case TextAlign.left:
      case TextAlign.start:
        return MainAxisAlignment.start;
      case TextAlign.right:
      case TextAlign.end:
        return MainAxisAlignment.end;
      case TextAlign.center:
      case TextAlign.justify:
        return MainAxisAlignment.center;
    }
  }
}