import 'dart:io';

import 'package:health/health.dart';

/// 设备健康数据读取服务
///
/// 封装 HealthKit (iOS) / Health Connect (Android) 的数据读取。
/// 返回标准化的 [DeviceHealthData]，供 BLoC 和 API 服务使用。
class HealthDeviceService {
  final Health _health = Health();

  /// 需要申请的健康数据类型
  static const List<HealthDataType> _dataTypes = [
    HealthDataType.STEPS,
    HealthDataType.ACTIVE_ENERGY_BURNED, // 卡路里
    HealthDataType.DISTANCE_DELTA, // 跑步/骑行距离
    HealthDataType.EXERCISE_TIME, // 运动时长
    HealthDataType.SLEEP_IN_BED, // 睡眠
  ];

  /// 对应的读取权限
  static List<HealthDataAccess> get _permissions =>
      List.filled(_dataTypes.length, HealthDataAccess.READ);

  /// 请求健康数据读取权限
  ///
  /// 返回 true 表示用户授权成功。
  /// iOS 会弹出系统授权弹窗；Android 会跳转 Health Connect 授权页。
  Future<bool> requestPermissions() async {
    try {
      final granted = await _health.requestAuthorization(
        _dataTypes,
        permissions: _permissions,
      );
      return granted;
    } catch (e) {
      return false;
    }
  }

  /// 检查是否已有权限
  Future<bool> hasPermissions() async {
    try {
      return await _health.hasPermissions(_dataTypes, permissions: _permissions) ?? false;
    } catch (e) {
      return false;
    }
  }

  /// 读取指定日期的健康数据
  ///
  /// [date] 默认为今天。返回标准化的 [DeviceHealthData]。
  /// 如果权限不足或读取失败，返回空数据（不抛异常）。
  Future<DeviceHealthData> fetchTodayData({DateTime? date}) async {
    final targetDate = date ?? DateTime.now();
    final startOfDay = DateTime(targetDate.year, targetDate.month, targetDate.day);
    final endOfDay = startOfDay.add(const Duration(days: 1));

    try {
      // 批量读取所有数据类型
      final healthData = await _health.getHealthDataFromTypes(
        types: _dataTypes,
        startTime: startOfDay,
        endTime: endOfDay,
      );

      return _parseHealthData(healthData, startOfDay, endOfDay);
    } catch (e) {
      return DeviceHealthData.empty();
    }
  }

  /// 解析原始健康数据为标准化结构
  DeviceHealthData _parseHealthData(
    List<HealthDataPoint> data,
    DateTime start,
    DateTime end,
  ) {
    int steps = 0;
    double calories = 0;
    double distanceKm = 0;
    int exerciseMinutes = 0;
    double sleepHours = 0;

    for (final point in data) {
      // 过滤掉非当天数据（health插件可能返回边界数据）
      if (point.dateFrom.isBefore(start) || point.dateFrom.isAfter(end)) continue;

      final value = (point.value as NumericHealthValue).numericValue;

      switch (point.type) {
        case HealthDataType.STEPS:
          steps += value.toInt();
        case HealthDataType.ACTIVE_ENERGY_BURNED:
          calories += value; // 单位 kcal
        case HealthDataType.DISTANCE_DELTA:
          distanceKm += value / 1000.0; // 米 → 公里
        case HealthDataType.EXERCISE_TIME:
          exerciseMinutes += value.toInt(); // 分钟
        case HealthDataType.SLEEP_IN_BED:
          sleepHours += value / 60.0; // 分钟 → 小时
        default:
          break;
      }
    }

    return DeviceHealthData(
      steps: steps,
      calories: calories.round(),
      runningDistanceKm: distanceKm, // 跑步+骑行总距离，后续可细分
      exerciseMinutes: exerciseMinutes,
      sleepHours: sleepHours,
    );
  }

  /// 打开系统健康设置页（引导用户授权）
  Future<void> openHealthSettings() async {
    try {
      await _health.openHealthConnectSettings();
    } catch (_) {
      // iOS 没有直接打开设置的方法，忽略
    }
  }
}

/// 标准化的设备健康数据
///
/// 与后端 HealthData 接口对齐，用于传递给 HealthApiService。
class DeviceHealthData {
  final int steps;
  final int calories;
  final double runningDistanceKm;
  final int exerciseMinutes;
  final double sleepHours;

  const DeviceHealthData({
    required this.steps,
    required this.calories,
    required this.runningDistanceKm,
    required this.exerciseMinutes,
    required this.sleepHours,
  });

  factory DeviceHealthData.empty() => const DeviceHealthData(
        steps: 0,
        calories: 0,
        runningDistanceKm: 0,
        exerciseMinutes: 0,
        sleepHours: 0,
      );

  bool get isEmpty => steps == 0 && calories == 0 && runningDistanceKm == 0;
}
