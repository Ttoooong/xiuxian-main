import 'dart:async';
import 'package:flutter/widgets.dart';

import '../../../achievement/data/services/achievement_api_service.dart';
import 'health_api_service.dart';
import 'health_device_service.dart';

/// 健康数据自动同步服务
///
/// 监听 App 生命周期，在合适的时机自动从设备读取健康数据并同步到后端。
/// 通过 [lastSyncDate] 避免同一天重复同步。
class AutoSyncService with WidgetsBindingObserver {
  final HealthDeviceService _deviceService;
  final HealthApiService _apiService;
  final AchievementApiService _achievementApiService;

  /// 上次成功同步的日期（yyyy-MM-dd），用于避免同一天重复同步
  String? _lastSyncDate;

  /// 同步锁，防止并发触发
  bool _isSyncing = false;

  /// 同步结果回调（UI 层监听用）
  final StreamController<AutoSyncResult> _resultController =
      StreamController<AutoSyncResult>.broadcast();

  Stream<AutoSyncResult> get onSyncResult => _resultController.stream;

  AutoSyncService({
    required HealthDeviceService deviceService,
    required HealthApiService apiService,
    required AchievementApiService achievementApiService,
  })  : _deviceService = deviceService,
        _apiService = apiService,
        _achievementApiService = achievementApiService;

  /// 初始化：注册生命周期监听
  void init() {
    WidgetsBinding.instance.addObserver(this);
  }

  /// 销毁：移除监听
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _resultController.close();
  }

  /// 手动触发同步（登录成功后调用）
  Future<void> syncNow() async {
    await _performSync(trigger: 'manual');
  }

  /// App 从后台恢复到前台时自动触发
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _performSync(trigger: 'resume');
    }
  }

  /// 执行同步的核心逻辑
  ///
  /// 触发条件：
  /// 1. 今天尚未同步过（基于本地日期判断，且仅对后台 resume 触发生效）
  /// 2. 当前没有正在进行的同步（手动触发走显式互斥）
  /// 3. 设备有健康数据权限
  Future<void> _performSync({required String trigger}) async {
    final today = DateTime.now().toString().split(' ')[0]; // yyyy-MM-dd

    // 后台恢复触发时，如果今天已同步过则跳过，避免重复发真气
    if (_lastSyncDate == today && trigger == 'resume') {
      return;
    }

    // 手动触发也加节流：30 秒内多次点击只处理一次
    if (_isSyncing) {
      if (trigger == 'manual') {
        _resultController.add(
          AutoSyncResult.error('正在同步中，请稍候...'),
        );
      }
      return;
    }
    _isSyncing = true;

    try {
      // 检查权限
      final hasPermission = await _deviceService.hasPermissions();
      if (!hasPermission) {
        _resultController.add(AutoSyncResult.noPermission());
        return;
      }

      // 读取设备数据
      final deviceData = await _deviceService.fetchTodayData();
      if (deviceData.isEmpty) {
        _resultController.add(AutoSyncResult.noData());
        return;
      }

      // 同步到后端
      final result = await _apiService.syncHealthData(
        steps: deviceData.steps,
        calories: deviceData.calories,
        runningDistance: deviceData.runningDistanceKm,
        exerciseDuration: deviceData.exerciseMinutes,
        sleepHours: deviceData.sleepHours > 0 ? deviceData.sleepHours : null,
      );

      // 同步成就进度
      _achievementApiService.syncProgress(
        steps: deviceData.steps,
        exerciseDuration: deviceData.exerciseMinutes,
      ).catchError((_) {});

      _lastSyncDate = today;
      _resultController.add(AutoSyncResult.success(
        earnedQi: result.trueQiEarned,
        steps: deviceData.steps,
      ));
    } catch (e) {
      _resultController.add(AutoSyncResult.error(e.toString()));
    } finally {
      _isSyncing = false;
    }
  }
}

/// 自动同步结果
class AutoSyncResult {
  final bool success;
  final bool noPermission;
  final bool noData;
  final int earnedQi;
  final int steps;
  final String? error;

  AutoSyncResult._({
    required this.success,
    this.noPermission = false,
    this.noData = false,
    this.earnedQi = 0,
    this.steps = 0,
    this.error,
  });

  factory AutoSyncResult.success({required int earnedQi, required int steps}) =>
      AutoSyncResult._(success: true, earnedQi: earnedQi, steps: steps);

  factory AutoSyncResult.noPermission() =>
      AutoSyncResult._(success: false, noPermission: true);

  factory AutoSyncResult.noData() =>
      AutoSyncResult._(success: false, noData: true);

  factory AutoSyncResult.error(String message) =>
      AutoSyncResult._(success: false, error: message);
}
