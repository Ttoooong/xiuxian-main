import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/services/health_api_service.dart';
import '../../data/services/health_device_service.dart';
import 'health_event.dart';
import 'health_state.dart';

/// 健康模块 BLoC
///
/// 管理健康数据的同步、历史记录和统计数据。
class HealthBloc extends Bloc<HealthEvent, HealthState> {
  final HealthApiService _healthApiService;
  final HealthDeviceService _deviceService;

  HealthBloc({
    required HealthApiService healthApiService,
    required HealthDeviceService deviceService,
  })  : _healthApiService = healthApiService,
        _deviceService = deviceService,
        super(const HealthInitial()) {
    on<AutoSyncFromDevice>(_onAutoSyncFromDevice);
    on<RequestHealthPermission>(_onRequestHealthPermission);
    on<LoadHealthHistory>(_onLoadHealthHistory);
    on<LoadHealthStats>(_onLoadHealthStats);
    on<ResetHealthSyncStatus>(_onResetHealthSyncStatus);
  }

  /// 从设备自动读取健康数据并同步到后端
  ///
  /// 流程：检查权限 → 读取设备数据 → POST到后端 → 发射成功状态
  Future<void> _onAutoSyncFromDevice(
    AutoSyncFromDevice event,
    Emitter<HealthState> emit,
  ) async {
    emit(const HealthLoading());

    try {
      // 检查权限，无权限则引导授权
      final hasPermission = await _deviceService.hasPermissions();
      if (!hasPermission) {
        final granted = await _deviceService.requestPermissions();
        if (!granted) {
          emit(const HealthPermissionDenied());
          return;
        }
      }

      // 读取设备今日健康数据
      final deviceData = await _deviceService.fetchTodayData();
      if (deviceData.isEmpty) {
        emit(const HealthError('未读取到今日健康数据，请确认手机已记录运动数据'));
        return;
      }

      // 同步到后端（runningDistance 以 km 为单位）
      final result = await _healthApiService.syncHealthData(
        steps: deviceData.steps,
        calories: deviceData.calories,
        runningDistance: deviceData.runningDistanceKm,
        exerciseDuration: deviceData.exerciseMinutes,
      );

      emit(HealthSyncSuccess(
        earnedQi: result.trueQiEarned,
        earnedMultiplier: result.multiplier,
      ));

      // 同步成功后自动刷新历史记录
      await _refreshHistory(emit);
    } catch (e) {
      emit(HealthError('同步失败: ${e.toString()}'));
    }
  }

  /// 请求设备健康数据权限
  Future<void> _onRequestHealthPermission(
    RequestHealthPermission event,
    Emitter<HealthState> emit,
  ) async {
    final granted = await _deviceService.requestPermissions();
    if (!granted) {
      emit(const HealthPermissionDenied());
    }
  }

  /// 加载健康数据历史
  Future<void> _onLoadHealthHistory(
    LoadHealthHistory event,
    Emitter<HealthState> emit,
  ) async {
    emit(const HealthLoading());

    try {
      final result = await _healthApiService.getHistory(
        page: event.page,
        pageSize: event.pageSize,
      );
      emit(HealthHistoryLoaded(
        records: result.records,
        total: result.total,
        page: result.page,
      ));
    } catch (e) {
      emit(HealthError(e.toString()));
    }
  }

  /// 加载健康数据统计
  Future<void> _onLoadHealthStats(
    LoadHealthStats event,
    Emitter<HealthState> emit,
  ) async {
    emit(const HealthLoading());

    try {
      final stats = await _healthApiService.getStats(period: event.period);
      emit(HealthStatsLoaded(stats));
    } catch (e) {
      emit(HealthError(e.toString()));
    }
  }

  /// 重置同步状态
  void _onResetHealthSyncStatus(
    ResetHealthSyncStatus event,
    Emitter<HealthState> emit,
  ) {
    emit(const HealthInitial());
  }

  /// 刷新历史记录（同步成功后调用）
  Future<void> _refreshHistory(Emitter<HealthState> emit) async {
    try {
      final historyResult = await _healthApiService.getHistory();
      emit(HealthHistoryLoaded(
        records: historyResult.records,
        total: historyResult.total,
        page: historyResult.page,
      ));
    } catch (_) {
      // 历史刷新失败不影响同步结果
    }
  }
}
