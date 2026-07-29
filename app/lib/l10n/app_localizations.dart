import 'package:flutter/material.dart';

import 'translations.dart';

/// 应用国际化（基于 translations.dart 的轻量包装）
/// - 旧代码 `AppLocalizations.of(context).appName` 仍可用
/// - 推荐用 `context.t('key')` 或全局 `t('key')`
class AppLocalizations {
  const AppLocalizations(this.locale);

  final Locale locale;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  // 通用快捷方法（向后兼容旧 API）
  String get appName => t('common.app_name');
  String get loading => t('common.loading');
  String get confirm => t('common.confirm');
  String get cancel => t('common.cancel');
  String get save => t('common.save');
  String get delete => t('common.delete');
  String get edit => t('common.edit');
  String get retry => t('common.retry');
  String get success => t('common.success');
  String get error => t('common.error');
  String get warning => t('common.warning');

  // 认证
  String get login => t('auth.login');
  String get register => t('auth.register');
  String get logout => t('auth.logout');
  String get phone => t('auth.phone');
  String get password => t('auth.password');
  String get confirmPassword => t('auth.confirm_password');
  String get verificationCode => t('auth.verification_code');
  String get sendCode => t('auth.send_code');
  String get nickname => t('auth.nickname');
  String get forgotPassword => t('auth.forgot_password');
  String get noAccount => t('auth.no_account');
  String get hasAccount => t('auth.has_account');
  String get loginSuccess => t('auth.login_success');
  String get registerSuccess => t('auth.register_success');
  String get logoutSuccess => t('auth.logout_success');

  // 错误
  String get networkError => t('common.network_error');
  String get serverError => t('common.server_error');
  String get unknownError => t('common.unknown_error');

  // 首页
  String get practice => t('home.tab_practice');
  String get realm => t('realm.title');
  String get profile => t('home.tab_profile');
  String get todayTrueQi => t('home.today_qi');
  String get todaySteps => t('home.today_steps');
  String get totalTrueQi => t('home.total_qi');
  String get totalSteps => t('home.total_steps');
  String get practiceDays => t('home.practice_days');
  String get sync => t('home.sync');

  // 境界
  String get realmLevel => t('realm.level');
  String get realmMultiplier => t('realm.multiplier');
  String get nextRealm => t('home.next_realm');
  String get requiredTrueQi => t('realm.required_qi');
  String get breakthroughTask => t('realm.breakthrough_task');

  // 设置
  String get settings => t('settings.title');
  String get help => t('home.feedback');
  String get about => t('settings.about');
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  bool isSupported(Locale locale) {
    return ['zh', 'en'].contains(locale.languageCode);
  }

  @override
  Future<AppLocalizations> load(Locale locale) async {
    return AppLocalizations(locale);
  }

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}
