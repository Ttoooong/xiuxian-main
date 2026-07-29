import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

/// Accessibility helpers: semantic labels, focus traversal, and
/// a debouncer for inputs (search bars, etc.).
class A11y {
  A11y._();

  /// Wraps [child] with a Semantics node that announces [label] on tap
  /// (e.g. for icon-only buttons).
  static Widget label({required String label, required Widget child, VoidCallback? onTap}) {
    return Semantics(
      label: label,
      button: onTap != null,
      onTap: onTap,
      child: ExcludeSemantics(child: child),
    );
  }

  /// Announces [message] via the platform screen reader.
  /// Falls back to a no-op if the platform doesn't support it.
  // ignore: deprecated_member_use_from_same_package
  static Future<void> announce(BuildContext context, String message) async {
    SemanticsService.announce(message, Directionality.of(context));
  }
}

/// Debouncer that delays invocation of a callback until [delay] elapses
/// after the last call. Useful for search-as-you-type.
class Debouncer {
  final Duration delay;
  Timer? _timer;

  Debouncer({this.delay = const Duration(milliseconds: 350)});

  void run(VoidCallback action) {
    _timer?.cancel();
    _timer = Timer(delay, action);
  }

  void cancel() {
    _timer?.cancel();
    _timer = null;
  }

  void dispose() => cancel();
}

/// Throttles calls to at most one per [interval].
class Throttler {
  final Duration interval;
  bool _running = false;
  VoidCallback? _pending;

  Throttler({this.interval = const Duration(milliseconds: 1000)});

  void run(VoidCallback action) {
    if (_running) {
      _pending = action;
      return;
    }
    _running = true;
    action();
    Timer(interval, () {
      _running = false;
      if (_pending != null) {
        final next = _pending!;
        _pending = null;
        run(next);
      }
    });
  }
}