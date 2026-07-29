import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// 文字缩放档位（T2.5 大字体调试）
///
/// 设计动机：
/// - 系统字体设置会被全局影响；本 cubit 在系统之外叠加一档"调试缩放"
/// - 档位 1.0 = 不缩放（与系统一致），2.0 = 等价于系统设置里的"最大"
/// - 仅在 dev / QA / 辅助功能场景下使用
class TextScaleCubit extends Cubit<double> {
  static const _storageKey = 'text_scale_multiplier';

  static const List<double> preset = <double>[1.0, 1.3, 1.5, 1.8, 2.0];

  TextScaleCubit() : super(1.0);

  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getDouble(_storageKey);
    if (raw != null && raw > 0) {
      emit(raw.clamp(0.8, 2.5));
    }
  }

  Future<void> set(double scale) async {
    final clamped = scale.clamp(0.8, 2.5);
    if (clamped == state) return;
    emit(clamped);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setDouble(_storageKey, clamped);
  }

  Future<void> reset() => set(1.0);

  String get label {
    final s = state;
    if (s == 1.0) return '默认 (1.0x)';
    return '${s.toStringAsFixed(1)}x';
  }
}

TextScaler textScalerFor(double multiplier) {
  return TextScaler.linear(multiplier);
}
