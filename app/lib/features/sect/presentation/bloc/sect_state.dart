import 'package:equatable/equatable.dart';

import '../../data/services/sect_api_service.dart';

/// 宗门状态基类
abstract class SectState extends Equatable {
  const SectState();

  @override
  List<Object?> get props => [];
}

/// 初始状态
class SectInitial extends SectState {
  const SectInitial();
}

/// 加载中
class SectLoading extends SectState {
  const SectLoading();
}

/// 我的宗门加载完成
class MySectLoaded extends SectState {
  final Sect? mySect;
  final List<Sect> sectList;

  const MySectLoaded({
    this.mySect,
    this.sectList = const [],
  });

  @override
  List<Object?> get props => [mySect, sectList];

  MySectLoaded copyWith({
    Sect? mySect,
    bool clearMySect = false,
    List<Sect>? sectList,
  }) {
    return MySectLoaded(
      mySect: clearMySect ? null : (mySect ?? this.mySect),
      sectList: sectList ?? this.sectList,
    );
  }
}

/// 宗门列表加载完成
class SectListLoaded extends SectState {
  final List<Sect> sects;
  final int page;
  final bool hasMore;

  const SectListLoaded({
    this.sects = const [],
    this.page = 1,
    this.hasMore = false,
  });

  @override
  List<Object?> get props => [sects, page, hasMore];
}

/// 宗门操作成功
class SectActionSuccess extends SectState {
  final String message;
  final Sect? mySect;
  final List<Sect>? sectList;

  const SectActionSuccess({
    required this.message,
    this.mySect,
    this.sectList,
  });

  @override
  List<Object?> get props => [message, mySect, sectList];
}

/// 宗门错误
class SectError extends SectState {
  final String message;

  const SectError(this.message);

  @override
  List<Object?> get props => [message];
}
