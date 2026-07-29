import 'package:flutter/foundation.dart';

/// API 配置常量
class ApiConstants {
  ApiConstants._();

  /// 基础 URL - 开发环境
  static const String devBaseUrl = 'http://localhost:3000/api/v1';

  /// 基础 URL - 生产环境
  static const String prodBaseUrl = 'https://api.xiuxian.health/api/v1';

  /// 当前环境基础 URL - 根据构建模式自动切换
  /// - Debug 构建: http://localhost:3000/api/v1 (开发)
  /// - Release 构建: https://api.xiuxian.health/api/v1 (生产)
  static String get baseUrl {
    if (kDebugMode) {
      return devBaseUrl;
    } else {
      return prodBaseUrl;
    }
  }

  /// 连接超时时间（毫秒）
  static const int connectTimeout = 15000;

  /// 接收超时时间（毫秒）
  static const int receiveTimeout = 15000;

  /// API 路径
  static const String auth = '/auth';
  static const String login = '/auth/login';
  static const String register = '/auth/register';
  static const String sendSms = '/auth/sms/send';
  static const String refreshToken = '/auth/refresh-token';
  static const String profile = '/auth/me';
  static const String logout = '/auth/logout';

  /// 健康数据
  static const String healthSync = '/health/sync';
  static const String healthStats = '/health/stats';
  static const String healthHistory = '/health/history';

  /// 真气系统
  static const String trueQi = '/true-qi';
  static const String trueQiLogs = '/true-qi/logs';

  /// 排行榜
  static const String ranks = '/leaderboard/ranks';
  static const String rankTrueQi = '/leaderboard/ranks/true-qi';
  static const String rankSteps = '/leaderboard/ranks/steps';
  static const String rankRealm = '/leaderboard/ranks/realm';
  static const String myRank = '/leaderboard/ranks/my-rank';

  /// 推送（T5）
  static const String pushRegister = '/push/register';
  static const String pushUnregister = '/push/unregister';
  static const String pushDevices = '/push/devices';
}
