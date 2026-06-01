import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/services/realm_api_service.dart';
import 'realm_event.dart';
import 'realm_state.dart';

/// 境界模块 BLoC
///
/// 管理境界数据的加载、突破开始和突破完成。
class RealmBloc extends Bloc<RealmEvent, RealmState> {
  final RealmApiService _realmApiService;

  RealmBloc({required RealmApiService realmApiService})
      : _realmApiService = realmApiService,
        super(const RealmInitial()) {
    on<LoadRealmData>(_onLoadRealmData);
    on<StartBreakthrough>(_onStartBreakthrough);
    on<CompleteBreakthrough>(_onCompleteBreakthrough);
  }

  /// 加载境界数据（并行请求突破状态、所有境界、用户境界）
  Future<void> _onLoadRealmData(
    LoadRealmData event,
    Emitter<RealmState> emit,
  ) async {
    emit(const RealmLoading());

    try {
      final results = await Future.wait([
        _realmApiService.getBreakthroughStatus().catchError((e) => null),
        _realmApiService.getAllRealms(),
        _realmApiService.getUserRealm().catchError((e) => null),
      ]);

      emit(RealmLoaded(
        status: results[0] as BreakthroughStatus?,
        allRealms: results[1] as List<RealmConfig>,
        userRealm: results[2] as UserRealm?,
      ));
    } catch (e) {
      emit(RealmError(e.toString()));
    }
  }

  /// 开始突破
  Future<void> _onStartBreakthrough(
    StartBreakthrough event,
    Emitter<RealmState> emit,
  ) async {
    final currentState = state;
    if (currentState is! RealmLoaded) return;

    try {
      final result = await _realmApiService.startBreakthrough();

      emit(BreakthroughStarted(
        result: result,
        previousData: currentState,
      ));

      // 突破成功后重新加载数据以获取最新状态
      if (result.success) {
        await _reloadData(emit);
      }
    } catch (e) {
      emit(RealmError(e.toString()));
      // 恢复之前的状态
      emit(currentState);
    }
  }

  /// 完成突破
  Future<void> _onCompleteBreakthrough(
    CompleteBreakthrough event,
    Emitter<RealmState> emit,
  ) async {
    final currentState = state;
    if (currentState is! RealmLoaded) return;

    try {
      final result = await _realmApiService.completeBreakthrough(event.taskId);

      emit(BreakthroughCompleted(
        result: result,
        previousData: currentState,
      ));

      // 突破成功后重新加载数据以获取最新状态
      if (result.success) {
        await _reloadData(emit);
      }
    } catch (e) {
      emit(RealmError(e.toString()));
      // 恢复之前的状态
      emit(currentState);
    }
  }

  /// 重新加载境界数据
  Future<void> _reloadData(Emitter<RealmState> emit) async {
    try {
      final results = await Future.wait([
        _realmApiService.getBreakthroughStatus().catchError((e) => null),
        _realmApiService.getAllRealms(),
        _realmApiService.getUserRealm().catchError((e) => null),
      ]);

      emit(RealmLoaded(
        status: results[0] as BreakthroughStatus?,
        allRealms: results[1] as List<RealmConfig>,
        userRealm: results[2] as UserRealm?,
      ));
    } catch (_) {
      // 重新加载失败时不改变当前状态
    }
  }
}
