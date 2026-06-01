import 'package:equatable/equatable.dart';

import '../../data/services/realm_api_service.dart';

/// 境界模块状态基类
abstract class RealmState extends Equatable {
  const RealmState();

  @override
  List<Object?> get props => [];
}

/// 初始状态
class RealmInitial extends RealmState {
  const RealmInitial();
}

/// 加载中
class RealmLoading extends RealmState {
  const RealmLoading();
}

/// 境界数据加载成功
class RealmLoaded extends RealmState {
  final BreakthroughStatus? status;
  final List<RealmConfig> allRealms;
  final UserRealm? userRealm;

  const RealmLoaded({
    this.status,
    this.allRealms = const [],
    this.userRealm,
  });

  @override
  List<Object?> get props => [status, allRealms, userRealm];

  /// 从现有状态创建副本并更新部分字段
  RealmLoaded copyWith({
    BreakthroughStatus? status,
    List<RealmConfig>? allRealms,
    UserRealm? userRealm,
  }) {
    return RealmLoaded(
      status: status ?? this.status,
      allRealms: allRealms ?? this.allRealms,
      userRealm: userRealm ?? this.userRealm,
    );
  }
}

/// 突破已开始（任务进行中）
class BreakthroughStarted extends RealmState {
  final StartBreakthroughResult result;
  final RealmLoaded previousData;

  const BreakthroughStarted({
    required this.result,
    required this.previousData,
  });

  @override
  List<Object?> get props => [result, previousData];
}

/// 突破已完成
class BreakthroughCompleted extends RealmState {
  final CompleteBreakthroughResult result;
  final RealmLoaded previousData;

  const BreakthroughCompleted({
    required this.result,
    required this.previousData,
  });

  @override
  List<Object?> get props => [result, previousData];
}

/// 加载失败
class RealmError extends RealmState {
  final String message;

  const RealmError(this.message);

  @override
  List<Object?> get props => [message];
}
