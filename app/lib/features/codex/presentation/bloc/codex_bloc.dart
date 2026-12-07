import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/services/codex_api_service.dart';
import 'codex_event.dart';
import 'codex_state.dart';

/// 图鉴模块 BLoC
///
/// 管理全量武学/秘籍图鉴的加载与本地筛选。
/// 筛选在前端做，避免每次输入都打服务端。
class CodexBloc extends Bloc<CodexEvent, CodexState> {
  final CodexApiService _apiService;

  CodexBloc({required CodexApiService apiService})
      : _apiService = apiService,
        super(const CodexInitial()) {
    on<LoadCodex>(_onLoad);
    on<FilterBySect>(_onFilterBySect);
    on<FilterByStatus>(_onFilterByStatus);
    on<SearchCodex>(_onSearch);
  }

  /// 加载图鉴
  Future<void> _onLoad(LoadCodex event, Emitter<CodexState> emit) async {
    emit(const CodexLoading());
    try {
      final arts = await _apiService.getMartialArts();
      final manuals = event.includeManuals
          ? await _apiService
              .getManuals()
              .catchError((Object e) => <CodexManual>[])
          : <CodexManual>[];
      final breakdown = await _apiService
          .getPowerBreakdown()
          .catchError((Object e) => null);

      emit(CodexLoaded(
        martialArts: arts,
        manuals: manuals,
        powerBreakdown: breakdown,
      ));
    } catch (e) {
      debugPrint('加载图鉴失败: $e');
      emit(const CodexError('加载图鉴失败，请重试'));
    }
  }

  /// 按门派筛选
  void _onFilterBySect(FilterBySect event, Emitter<CodexState> emit) {
    final current = state;
    if (current is! CodexLoaded) return;
    if (event.sectId == null) {
      emit(current.copyWith(clearSectFilter: true));
    } else {
      emit(current.copyWith(sectFilter: event.sectId));
    }
  }

  /// 按状态筛选
  void _onFilterByStatus(FilterByStatus event, Emitter<CodexState> emit) {
    final current = state;
    if (current is! CodexLoaded) return;
    emit(current.copyWith(statusFilter: event.status));
  }

  /// 搜索
  void _onSearch(SearchCodex event, Emitter<CodexState> emit) {
    final current = state;
    if (current is! CodexLoaded) return;
    emit(current.copyWith(keyword: event.keyword));
  }
}
