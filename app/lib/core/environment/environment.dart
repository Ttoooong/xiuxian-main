import 'package:flutter/foundation.dart';

/// 应用环境配置
///
/// 根据 Flutter 构建模式自动判断当前环境：
/// - Debug 构建: development (开发环境)
/// - Release 构建: production (生产环境)
enum AppEnvironment {
  development,
  production,
}

/// 应用环境工具类
///
/// 使用示例：
/// ```dart
/// if (Environment.isDevelopment) {
///   // 开发环境逻辑
/// } else {
///   // 生产环境逻辑
/// }
/// ```
abstract class Environment {
  /// 当前环境
  static AppEnvironment get current {
    return kDebugMode ? AppEnvironment.development : AppEnvironment.production;
  }

  /// 是否为开发环境
  static bool get isDevelopment => kDebugMode;

  /// 是否为生产环境
  static bool get isProduction => !kDebugMode;

  /// 获取当前环境的描述字符串
  static String get environmentName {
    return isDevelopment ? 'development' : 'production';
  }

  /// 获取当前环境的 API 基础地址
  static String get apiBaseUrl {
    return isDevelopment
        ? 'http://localhost:3000/api/v1'
        : 'https://api.xiuxian.health/api/v1';
  }
}