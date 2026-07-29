import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/network/ws_client.dart';
import '../../data/services/sect_api_service.dart';
import 'sect_join_request_event.dart';
import 'sect_join_request_state.dart';

/// 宗门加入申请 BLoC
///
/// 责任：
/// - 自己提交/撤销申请、加载自己的历史
/// - 长者/宗主查看宗门待审批列表、审批
/// - 订阅 WS：长者收到新申请 + 申请人收到通过/拒绝结果
///
/// 此 BLoC 注册为 lazy 单例（见 DI），构造时即订阅 WS。
/// 一旦创建就永久监听，直到 app 进程退出。
class SectJoinRequestBloc extends Bloc<SectJoinRequestEvent, SectJoinRequestState> {
  final SectApiService _apiService;
  final WsClient _wsClient;
  StreamSubscription<WsEvent>? _wsSub;

  /// 当前正在查看的宗门（用于「长者正在 review 的宗门」与「实时新通知」关联）
  String? _activeSectId;

  SectJoinRequestBloc({
    required SectApiService apiService,
    required WsClient wsClient,
  })  : _apiService = apiService,
        _wsClient = wsClient,
        super(const SectJoinRequestInitial()) {
    on<LoadMyJoinRequests>(_onLoadMy);
    on<LoadPendingJoinRequests>(_onLoadPending);
    on<SubmitJoinRequest>(_onSubmit);
    on<CancelJoinRequest>(_onCancel);
    on<ReviewJoinRequest>(_onReview);
    on<WsJoinRequestReceived>(_onWsReceived);
    on<WsJoinApproved>(_onWsApproved);
    on<WsJoinRejected>(_onWsRejected);
    _subscribeWs();
  }

  void setActiveSect(String? sectId) {
    _activeSectId = sectId;
  }

  void _subscribeWs() {
    _wsSub?.cancel();
    _wsSub = _wsClient.events.listen((event) {
      if (event is SectJoinRequestEvent) {
        add(WsJoinRequestReceived(
          requestId: event.requestId,
          sectId: event.sectId,
          sectName: event.sectName,
          applicantId: event.applicantId,
          applicantNickname: event.applicantNickname,
          applicantRealmLevel: event.applicantRealmLevel,
          applicantNote: event.applicantNote,
        ));
      } else if (event is SectJoinApprovedEvent) {
        add(WsJoinApproved(requestId: event.requestId, sectId: event.sectId));
      } else if (event is SectJoinRejectedEvent) {
        add(WsJoinRejected(
          requestId: event.requestId,
          sectId: event.sectId,
          reviewNote: event.reviewNote,
        ));
      }
    });
  }

  @override
  Future<void> close() {
    _wsSub?.cancel();
    return super.close();
  }

  // ============ Handlers ============

  Future<void> _onLoadMy(
    LoadMyJoinRequests event,
    Emitter<SectJoinRequestState> emit,
  ) async {
    emit(const SectJoinRequestLoading());
    try {
      final items = await _apiService.listMyJoinRequests();
      emit(MyJoinRequestsLoaded(items));
    } catch (e) {
      emit(SectJoinRequestError('加载我的申请失败: $e'));
    }
  }

  Future<void> _onLoadPending(
    LoadPendingJoinRequests event,
    Emitter<SectJoinRequestState> emit,
  ) async {
    emit(const SectJoinRequestLoading());
    try {
      _activeSectId = event.sectId;
      final items = await _apiService.listPendingJoinRequests(event.sectId);
      emit(PendingJoinRequestsLoaded(sectId: event.sectId, items: items));
    } catch (e) {
      emit(SectJoinRequestError('加载待审批列表失败: $e'));
    }
  }

  Future<void> _onSubmit(
    SubmitJoinRequest event,
    Emitter<SectJoinRequestState> emit,
  ) async {
    try {
      final request = await _apiService.submitJoinRequest(
        event.sectId,
        applicantNote: event.applicantNote,
      );
      emit(JoinRequestActionSuccess(message: '申请已提交，等待审批', request: request));
    } catch (e) {
      emit(SectJoinRequestError('提交申请失败: $e'));
    }
  }

  Future<void> _onCancel(
    CancelJoinRequest event,
    Emitter<SectJoinRequestState> emit,
  ) async {
    try {
      final request = await _apiService.cancelJoinRequest(event.requestId);
      emit(JoinRequestActionSuccess(message: '已撤销申请', request: request));
    } catch (e) {
      emit(SectJoinRequestError('撤销失败: $e'));
    }
  }

  Future<void> _onReview(
    ReviewJoinRequest event,
    Emitter<SectJoinRequestState> emit,
  ) async {
    // 先把当前待审批列表里的目标项移除，避免 UI 在审核期间闪烁
    final current = state;
    List<SectJoinRequest>? remainingItems;
    String? activeSect;
    if (current is PendingJoinRequestsLoaded) {
      remainingItems = current.items.where((r) => r.id != event.requestId).toList();
      activeSect = current.sectId;
      emit(PendingJoinRequestsLoaded(
        sectId: current.sectId,
        items: remainingItems,
        newSinceLastSeen: 0,
      ));
    }
    try {
      final result = await _apiService.reviewJoinRequest(
        event.requestId,
        decision: event.decision,
        reviewNote: event.reviewNote,
      );
      emit(JoinRequestActionSuccess(
        message: event.decision == 'approved' ? '已批准加入' : '已拒绝加入',
        request: result.request,
        joined: result.joined,
        previousPendingItems: remainingItems ?? const [],
        previousPendingSectId: activeSect,
      ));
    } catch (e) {
      // 失败时回滚：把刚移除的项加回去，让 UI 恢复原状
      if (remainingItems != null && activeSect != null) {
        final recovered = current is PendingJoinRequestsLoaded ? current.items : remainingItems;
        emit(PendingJoinRequestsLoaded(sectId: activeSect, items: recovered));
      }
      emit(SectJoinRequestError('${event.decision == 'approved' ? '批准' : '拒绝'}失败: $e'));
    }
  }

  Future<void> _onWsReceived(
    WsJoinRequestReceived event,
    Emitter<SectJoinRequestState> emit,
  ) async {
    // 长者侧：若当前正好在查看这个宗门的待审批列表，插一条到列表头
    final current = state;
    if (current is PendingJoinRequestsLoaded && current.sectId == event.sectId) {
      final newRequest = SectJoinRequest(
        id: event.requestId,
        sectId: event.sectId,
        userId: event.applicantId,
        applicantNote: event.applicantNote,
        status: 'pending',
        createdAt: DateTime.now(),
        nickname: event.applicantNickname,
        realmLevel: event.applicantRealmLevel,
      );
      final updated = [newRequest, ...current.items];
      emit(current.copyWith(
        items: updated,
        newSinceLastSeen: current.newSinceLastSeen + 1,
      ));
    }
    // 否则仅由 UI 层（比如 notification toast）从 stream 监听——此处不主动 emit 防止清屏
  }

  Future<void> _onWsApproved(
    WsJoinApproved event,
    Emitter<SectJoinRequestState> emit,
  ) async {
    emit(JoinRequestActionSuccess(
      message: '加入申请已通过，欢迎加入宗门！',
      joined: true,
    ));
  }

  Future<void> _onWsRejected(
    WsJoinRejected event,
    Emitter<SectJoinRequestState> emit,
  ) async {
    emit(JoinRequestActionSuccess(
      message: event.reviewNote != null && event.reviewNote!.isNotEmpty
          ? '加入申请被拒绝：${event.reviewNote}'
          : '加入申请被拒绝',
      joined: false,
    ));
  }
}