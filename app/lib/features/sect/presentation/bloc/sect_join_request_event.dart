import 'package:equatable/equatable.dart';

/// 宗门加入申请事件基类
abstract class SectJoinRequestEvent extends Equatable {
  const SectJoinRequestEvent();

  @override
  List<Object?> get props => [];
}

/// 加载自己提交的申请历史
class LoadMyJoinRequests extends SectJoinRequestEvent {
  const LoadMyJoinRequests();
}

/// 加载宗门待审批列表（长者/宗主）
class LoadPendingJoinRequests extends SectJoinRequestEvent {
  final String sectId;
  const LoadPendingJoinRequests(this.sectId);

  @override
  List<Object?> get props => [sectId];
}

/// 提交加入申请
class SubmitJoinRequest extends SectJoinRequestEvent {
  final String sectId;
  final String? applicantNote;
  const SubmitJoinRequest({required this.sectId, this.applicantNote});

  @override
  List<Object?> get props => [sectId, applicantNote];
}

/// 撤销自己的 pending 申请
class CancelJoinRequest extends SectJoinRequestEvent {
  final String requestId;
  const CancelJoinRequest(this.requestId);

  @override
  List<Object?> get props => [requestId];
}

/// 审批申请（长者/宗主）
class ReviewJoinRequest extends SectJoinRequestEvent {
  final String requestId;
  final String decision; // 'approved' | 'rejected'
  final String? reviewNote;
  const ReviewJoinRequest({
    required this.requestId,
    required this.decision,
    this.reviewNote,
  });

  @override
  List<Object?> get props => [requestId, decision, reviewNote];
}

/// WS 推送：新申请（长者侧）
class WsJoinRequestReceived extends SectJoinRequestEvent {
  final String requestId;
  final String sectId;
  final String sectName;
  final String applicantId;
  final String applicantNickname;
  final int applicantRealmLevel;
  final String? applicantNote;
  const WsJoinRequestReceived({
    required this.requestId,
    required this.sectId,
    required this.sectName,
    required this.applicantId,
    required this.applicantNickname,
    required this.applicantRealmLevel,
    this.applicantNote,
  });

  @override
  List<Object?> get props => [requestId, sectId, sectName, applicantId, applicantNickname, applicantRealmLevel, applicantNote];
}

/// WS 推送：申请通过（申请人侧）
class WsJoinApproved extends SectJoinRequestEvent {
  final String requestId;
  final String sectId;
  const WsJoinApproved({required this.requestId, required this.sectId});

  @override
  List<Object?> get props => [requestId, sectId];
}

/// WS 推送：申请被拒（申请人侧）
class WsJoinRejected extends SectJoinRequestEvent {
  final String requestId;
  final String sectId;
  final String? reviewNote;
  const WsJoinRejected({required this.requestId, required this.sectId, this.reviewNote});

  @override
  List<Object?> get props => [requestId, sectId, reviewNote];
}