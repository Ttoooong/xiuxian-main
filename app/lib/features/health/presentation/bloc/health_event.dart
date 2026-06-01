import 'package:equatable/equatable.dart';

/// 健康模块事件基类
abstract class HealthEvent extends Equatable {
  const HealthEvent();

  @override
  List<Object?> get props => [];
}

/// 从设备自动读取健康数据并同步
class AutoSyncFromDevice extends HealthEvent {
  const AutoSyncFromDevice();
}

/// 加载健康数据历史
class LoadHealthHistory extends HealthEvent {
  final int page;
  final int pageSize;

  const LoadHealthHistory({this.page = 1, this.pageSize = 30});

  @override
  List<Object?> get props => [page, pageSize];
}

/// 加载健康数据统计
class LoadHealthStats extends HealthEvent {
  final String period;

  const LoadHealthStats({this.period = 'week'});

  @override
  List<Object?> get props => [period];
}

/// 请求设备健康数据权限
class RequestHealthPermission extends HealthEvent {
  const RequestHealthPermission();
}

/// 重置同步状态
class ResetHealthSyncStatus extends HealthEvent {
  const ResetHealthSyncStatus();
}
