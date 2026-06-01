import 'package:flutter/material.dart';

/// 应用国际化
class AppLocalizations {
  const AppLocalizations(this.locale);

  final Locale locale;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  // 通用
  String get appName => '修仙养生录';
  String get loading => '加载中...';
  String get confirm => '确定';
  String get cancel => '取消';
  String get save => '保存';
  String get delete => '删除';
  String get edit => '编辑';
  String get retry => '重试';
  String get success => '成功';
  String get error => '错误';
  String get warning => '警告';

  // 认证
  String get login => '登录';
  String get register => '注册';
  String get logout => '退出登录';
  String get phone => '手机号';
  String get password => '密码';
  String get confirmPassword => '确认密码';
  String get verificationCode => '验证码';
  String get sendCode => '发送验证码';
  String get nickname => '昵称';
  String get forgotPassword => '忘记密码';
  String get noAccount => '还没有账号？';
  String get hasAccount => '已有账号？';
  String get loginSuccess => '登录成功';
  String get registerSuccess => '注册成功';
  String get logoutSuccess => '已退出登录';

  // 验证消息
  String get phoneRequired => '请输入手机号';
  String get phoneInvalid => '请输入正确的手机号';
  String get passwordRequired => '请输入密码';
  String get passwordTooShort => '密码长度至少6位';
  String get passwordNotMatch => '两次输入的密码不一致';
  String get codeRequired => '请输入验证码';
  String get codeInvalid => '验证码格式不正确';

  // 错误消息
  String get networkError => '网络连接失败，请检查网络设置';
  String get serverError => '服务器错误，请稍后重试';
  String get unknownError => '发生未知错误';

  // 首页
  String get practice => '修炼';
  String get realm => '境界';
  String get profile => '我的';
  String get todayTrueQi => '今日真气';
  String get todaySteps => '今日步数';
  String get totalTrueQi => '累计真气';
  String get totalSteps => '总步数';
  String get practiceDays => '修炼天数';
  String get sync => '同步';

  // 境界
  String get realmLevel => '境界等级';
  String get realmMultiplier => '境界倍率';
  String get nextRealm => '下一境界';
  String get requiredTrueQi => '需要真气';
  String get breakthroughTask => '突破任务';

  // 设置
  String get settings => '设置';
  String get help => '帮助与反馈';
  String get about => '关于';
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
