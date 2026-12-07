import 'package:equatable/equatable.dart';

import '../../data/services/jianghu_api_service.dart';

/// 江湖模块状态基类
abstract class JianghuState extends Equatable {
  const JianghuState();

  @override
  List<Object?> get props => [];
}

/// 初始状态
class JianghuInitial extends JianghuState {
  const JianghuInitial();
}

/// 加载中
class JianghuLoading extends JianghuState {
  const JianghuLoading();
}

/// 数据加载成功
class JianghuLoaded extends JianghuState {
  final JianghuStatus status;
  final List<JianghuMap> maps;
  final List<MartialArt> martialArts;
  final List<OwnedManual> manuals;

  const JianghuLoaded({
    required this.status,
    this.maps = const [],
    this.martialArts = const [],
    this.manuals = const [],
  });

  @override
  List<Object?> get props => [status, maps, martialArts, manuals];

  /// 复制并更新部分字段
  JianghuLoaded copyWith({
    JianghuStatus? status,
    List<JianghuMap>? maps,
    List<MartialArt>? martialArts,
    List<OwnedManual>? manuals,
  }) {
    return JianghuLoaded(
      status: status ?? this.status,
      maps: maps ?? this.maps,
      martialArts: martialArts ?? this.martialArts,
      manuals: manuals ?? this.manuals,
    );
  }
}

/// 结算完成（含本次获得的修为）
class JianghuSettled extends JianghuState {
  final JianghuLoaded previousData;
  final SettleResult result;

  const JianghuSettled({required this.previousData, required this.result});

  @override
  List<Object?> get props => [previousData, result];
}

/// 操作成功（进入副本 / 修炼 / 使用秘籍）
class JianghuActionSuccess extends JianghuState {
  final JianghuLoaded previousData;
  final String message;

  const JianghuActionSuccess({
    required this.previousData,
    required this.message,
  });

  @override
  List<Object?> get props => [previousData, message];
}

/// 加载失败
class JianghuError extends JianghuState {
  final String message;

  const JianghuError(this.message);

  @override
  List<Object?> get props => [message];
}
