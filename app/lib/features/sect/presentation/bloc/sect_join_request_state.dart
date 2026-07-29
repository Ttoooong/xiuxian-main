import 'package:equatable/equatable.dart';

import '../../data/services/sect_api_service.dart';

/// 宗门加入申请状态基类
abstract class SectJoinRequestState extends Equatable {
  const SectJoinRequestState();

  @override
  List<Object?> get props => [];
}

class SectJoinRequestInitial extends SectJoinRequestState {
  const SectJoinRequestInitial();
}

class SectJoinRequestLoading extends SectJoinRequestState {
  const SectJoinRequestLoading();
}

/// 我自己的申请历史
class MyJoinRequestsLoaded extends SectJoinRequestState {
  final List<SectJoinRequest> items;
  const MyJoinRequestsLoaded(this.items);

  @override
  List<Object?> get props => [items];
}

/// 宗门待审批列表（长者/宗主）
class PendingJoinRequestsLoaded extends SectJoinRequestState {
  final String sectId;
  final List<SectJoinRequest> items;
  final int newSinceLastSeen;

  const PendingJoinRequestsLoaded({
    required this.sectId,
    required this.items,
    this.newSinceLastSeen = 0,
  });

  @override
  List<Object?> get props => [sectId, items, newSinceLastSeen];

  PendingJoinRequestsLoaded copyWith({
    List<SectJoinRequest>? items,
    int? newSinceLastSeen,
  }) {
    return PendingJoinRequestsLoaded(
      sectId: sectId,
      items: items ?? this.items,
      newSinceLastSeen: newSinceLastSeen ?? this.newSinceLastSeen,
    );
  }
}

/// 操作成功（提交/撤销/审批完成后，附带最近一次操作结果）
///
/// 注：携带 [previousPendingItems] 是为了 UI 在审核成功后仍能渲染当前待审批列表，
/// 避免 JoinRequestActionSuccess 短暂把 PendingJoinRequestsLoaded 替换掉导致空白闪烁。
class JoinRequestActionSuccess extends SectJoinRequestState {
  final String message;
  final SectJoinRequest? request;
  final bool joined; // 仅 review 通过时为 true
  final List<SectJoinRequest> previousPendingItems;
  final String? previousPendingSectId;

  const JoinRequestActionSuccess({
    required this.message,
    this.request,
    this.joined = false,
    this.previousPendingItems = const [],
    this.previousPendingSectId,
  });

  @override
  List<Object?> get props => [message, request, joined, previousPendingItems, previousPendingSectId];
}

class SectJoinRequestError extends SectJoinRequestState {
  final String message;
  const SectJoinRequestError(this.message);

  @override
  List<Object?> get props => [message];
}