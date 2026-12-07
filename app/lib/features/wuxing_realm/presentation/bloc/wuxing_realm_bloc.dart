import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/services/wuxing_realm_api_service.dart';
import 'wuxing_realm_event.dart';
import 'wuxing_realm_state.dart';

/// 武侠境界 BLoC（Phase 3.1）
///
/// 管理境界数据加载、突破与突破历史。
class WuxingRealmBloc extends Bloc<WuxingRealmEvent, WuxingRealmState> {
  final WuxingRealmApiService _apiService;

  WuxingRealmBloc({required WuxingRealmApiService apiService})
      : _apiService = apiService,
        super(const WuxingRealmInitial()) {
    on<LoadWuxingRealm>(_onLoad);
    on<BreakthroughRealm>(_onBreakthrough);
    on<LoadBreakthroughHistory>(_onLoadHistory);
  }

  Future<void> _onLoad(
    LoadWuxingRealm event,
    Emitter<WuxingRealmState> emit,
  ) async {
    emit(const WuxingRealmLoading());
    try {
      final info = await _apiService.getRealm();
      final tiers = await _apiService.getTiers();
      final history = await _apiService.getHistory();
      emit(WuxingRealmLoaded(info: info, tiers: tiers, history: history));
    } catch (e) {
      emit(const WuxingRealmError('境界加载失败，请重试'));
    }
  }

  Future<void> _onBreakthrough(
    BreakthroughRealm event,
    Emitter<WuxingRealmState> emit,
  ) async {
    final current = state;
    if (current is! WuxingRealmLoaded) return;

    try {
      final outcome = await _apiService.breakthrough();
      emit(WuxingRealmBreakthroughDone(outcome: outcome, previous: current));

      // 刷新最新境界
      final info = await _apiService.getRealm();
      final history = await _apiService.getHistory();
      emit(WuxingRealmLoaded(info: info, tiers: current.tiers, history: history));
    } catch (e) {
      emit(const WuxingRealmError('突破失败，请重试'));
      emit(current);
    }
  }

  Future<void> _onLoadHistory(
    LoadBreakthroughHistory event,
    Emitter<WuxingRealmState> emit,
  ) async {
    final current = state;
    if (current is! WuxingRealmLoaded) return;
    try {
      final history = await _apiService.getHistory();
      emit(WuxingRealmLoaded(
        info: current.info,
        tiers: current.tiers,
        history: history,
      ));
    } catch (e) {
      // 历史刷新失败不影响主流程
    }
  }
}
