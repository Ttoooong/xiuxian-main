import 'package:flutter/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'strings_zh.dart';
import 'strings_en.dart';

/// 支持的语言
enum AppLocale {
  zh('zh', 'CN', '中文'),
  en('en', 'US', 'English');

  final String languageCode;
  final String countryCode;
  final String displayName;

  const AppLocale(this.languageCode, this.countryCode, this.displayName);

  static AppLocale fromCode(String? code) {
    if (code == null) return AppLocale.zh;
    final lang = code.toLowerCase().split(RegExp(r'[-_]')).first;
    return AppLocale.values.firstWhere(
      (l) => l.languageCode == lang,
      orElse: () => AppLocale.zh,
    );
  }

  Locale toLocale() => Locale(languageCode, countryCode);
}

/// 翻译管理器
class Translations {
  static const _storageKey = 'app_locale';

  static AppLocale _current = AppLocale.zh;
  static final ValueNotifier<AppLocale> notifier =
      ValueNotifier<AppLocale>(_current);

  static AppLocale get current => _current;

  /// 从 SharedPreferences 加载上次选择的语言
  static Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    final code = prefs.getString(_storageKey);
    _current = AppLocale.fromCode(code);
    notifier.value = _current;
  }

  /// 切换语言并持久化
  static Future<void> setLocale(AppLocale locale) async {
    if (_current == locale) return;
    _current = locale;
    notifier.value = locale;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_storageKey, locale.languageCode);
  }

  /// 根据当前语言获取 Map
  static Map<String, String> get _table =>
      _current == AppLocale.en ? enStrings : zhStrings;

  /// 简单查表（无参数）
  static String t(String key) {
    return _table[key] ?? zhStrings[key] ?? key;
  }

  /// 带参数查表。params 的 key 替换模板里的 ${key}
  static String tf(String key, [Map<String, dynamic>? params]) {
    var template = _table[key] ?? zhStrings[key] ?? key;
    if (params == null || params.isEmpty) return template;
    params.forEach((k, v) {
      template = template.replaceAll('\${$k}', v.toString());
    });
    return template;
  }

  /// 当前 Locale (供 MaterialApp 使用)
  static Locale get locale => _current.toLocale();
}

/// 全局简写（兼容旧用法）
String t(String key) => Translations.t(key);
String tf(String key, [Map<String, dynamic>? params]) =>
    Translations.tf(key, params);

/// BuildContext 扩展：通过 context 拿当前翻译（Locale 变更时 widget 自动 rebuild）
extension TranslationsContext on BuildContext {
  String t(String key) => Translations.t(key);
  String tf(String key, [Map<String, dynamic>? params]) =>
      Translations.tf(key, params);
  AppLocale get appLocale => Translations.current;
}
