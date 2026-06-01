import 'package:equatable/equatable.dart';

import '../../data/services/health_api_service.dart';

/// 健康模块状态基类
abstract class HealthState extends Equatable {
  const HealthState();

  @override
  List<Object?> get props => [];
}

/// 初始状态
class HealthInitial extends HealthState {
  const HealthInitial();
}

/// 加载中
class HealthLoading extends HealthState {
  const HealthLoading();
}

/// 同步成功
class HealthSyncSuccess extends HealthState {
  final int earnedQi;
  final double earnedMultiplier;

  const HealthSyncSuccess({
    required this.earnedQi,
    required this.earnedMultiplier,
  });

  @override
  List<Object?> get props => [earnedQi, earnedMultiplier];
}

/// 历史记录加载成功
class HealthHistoryLoaded extends HealthState {
  final List<HealthRecordItem> records;
  final int total;
  final int page;

  const HealthHistoryLoaded({
    required this.records,
    required this.total,
    required this.page,
  });

  @override
  List<Object?> get props => [records, total, page];
}

/// 统计数据加载成功
class HealthStatsLoaded extends HealthState {
  final HealthStatsResponse stats;

  const HealthStatsLoaded(this.stats);

  @override
  List<Object?> get props => [stats];
}

/// 设备权限已被拒绝（引导用户去设置页开启）
class HealthPermissionDenied extends HealthState {
  const HealthPermissionDenied();
}

/// 加载失败
class HealthError extends HealthState {
  final String message;

  const HealthError(this.message);

  @override
  List<Object?> get props => [message];
}
