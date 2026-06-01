import 'package:equatable/equatable.dart';

/// 境界模块事件基类
abstract class RealmEvent extends Equatable {
  const RealmEvent();

  @override
  List<Object?> get props => [];
}

/// 加载境界数据（突破状态、所有境界列表、用户境界信息）
class LoadRealmData extends RealmEvent {
  const LoadRealmData();
}

/// 开始突破
class StartBreakthrough extends RealmEvent {
  const StartBreakthrough();
}

/// 完成突破
class CompleteBreakthrough extends RealmEvent {
  final String taskId;

  const CompleteBreakthrough(this.taskId);

  @override
  List<Object?> get props => [taskId];
}
