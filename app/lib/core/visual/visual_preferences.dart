import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Plan 4 / T3.7 — "使用新版视觉图标" 全局开关。
///
/// 单进程内唯一 [ValueListenable] 入口；持久化到 [SharedPreferences]。
/// 任何视觉 widget 接入点（skill_page / pill_page / achievement_page / realm_page）
/// 都通过 [useVisualIcons] 决定走程序化 painter 还是回退到 emoji/Material icon。
///
/// 写入位置仅一处：settings_page 的开关 tile。
class VisualPreferences {
  VisualPreferences._();

  static const String _storageKey = 'use_visual_icons';

  /// True = 用程序化视觉层；False = 回退到 emoji / Material icon。
  static final ValueNotifier<bool> useVisualIcons =
      ValueNotifier<bool>(true);

  static bool _loaded = false;

  /// 在 `main()` 启动期调用一次。后续调用是幂等的。
  static Future<void> load() async {
    if (_loaded) return;
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getBool(_storageKey);
    // 默认 true（计划：默认开）
    useVisualIcons.value = raw ?? true;
    _loaded = true;
  }

  /// 设置并持久化。设置页保存按钮 / toggle onChanged 直接调用。
  static Future<void> setUseVisualIcons(bool value) async {
    if (useVisualIcons.value == value) return;
    useVisualIcons.value = value;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_storageKey, value);
  }
}