import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

/// a11y + lifecycle helpers shared by every visual widget in [core/visual].
///
/// All visual widgets in this module MUST consult [reducedMotion] when creating
/// their [AnimationController]. When the user has requested reduced motion
/// (either via [MediaQueryData.disableAnimations] or the in-app settings
/// toggle), controllers should collapse to a single-frame duration so the
/// effect still draws its final state but does not animate.
class AnimationUtils {
  AnimationUtils._();

  static const Duration _reducedDuration = Duration(milliseconds: 1);

  /// True if the user has requested reduced motion.
  ///
  /// Combines system [MediaQueryData.disableAnimations] with an optional
  /// in-app override. The in-app override lets the Settings page expose a
  /// "reduce motion" toggle that persists across launches.
  static bool reducedMotion(BuildContext context, {bool? userOverride}) {
    if (userOverride == true) return true;
    final media = MediaQuery.maybeOf(context);
    return media?.disableAnimations ?? false;
  }

  /// Returns the effective duration: either [base] or [_reducedDuration].
  static Duration effectiveDuration(
    BuildContext context,
    Duration base, {
    bool? userOverride,
  }) {
    return reducedMotion(context, userOverride: userOverride)
        ? _reducedDuration
        : base;
  }

  /// Same as [effectiveDuration] but clamped to at least 1ms so controllers
  /// don't throw on zero/negative input.
  static Duration safeDuration(
    BuildContext context,
    Duration base, {
    bool? userOverride,
  }) {
    final d = effectiveDuration(context, base, userOverride: userOverride);
    return d.inMicroseconds <= 0 ? _reducedDuration : d;
  }
}

/// Lifecycle-safe registry for [AnimationController] instances.
///
/// The visual layer can spawn many transient controllers (one per particle,
/// per overlay, per glyph). On route pop or page dispose we must dispose all
/// of them or the ticker leaks. [AnimationPool] makes that explicit and
/// testable.
///
/// Usage from a widget:
/// ```dart
/// late final AnimationController _c;
/// @override
/// void initState() {
///   super.initState();
///   _c = AnimationPool.register(this, AnimationController(
///     vsync: this,
///     duration: const Duration(seconds: 4),
///   ));
/// }
/// ```
class AnimationPool {
  AnimationPool._();

  static final Map<TickerProvider, Set<AnimationController>> _registry = {};

  /// Register a controller with its owner. Returns the same instance so call
  /// sites can keep a typed reference.
  static T register<T extends AnimationController>(
    TickerProvider owner,
    T controller,
  ) {
    _registry.putIfAbsent(owner, () => <AnimationController>{}).add(controller);
    return controller;
  }

  /// Dispose every controller registered under [owner]. Call this from
  /// [State.dispose] as a safety net even if individual controllers were
  /// disposed inline.
  static void disposeAll(TickerProvider owner) {
    final set = _registry.remove(owner);
    if (set == null) return;
    for (final c in set) {
      try {
        c.dispose();
      } catch (_) {
        // already disposed — swallow
      }
    }
  }

  /// Visible for tests: current number of registered controllers.
  static int debugCount(TickerProvider owner) =>
      _registry[owner]?.length ?? 0;
}
