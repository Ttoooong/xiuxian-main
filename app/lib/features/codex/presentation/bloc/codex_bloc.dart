import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/services/codex_api_service.dart';
import 'codex_event.dart';
import 'codex_state.dart';

/// 图鉴 BLoC（Phase 2）
///
/// 管理武学图鉴、秘籍图鉴与战力构成。
class CodexBloc extends Bloc<CodexEvent, CodexState> {
  final CodexApiService _apiService;

  CodexBloc({required CodexApiService apiService})
      : _apiService = apiService,
        super(const CodexInitial()) {
    on<LoadMartialCodex>(_onLoadMartialCodex);
    on<LoadManualCodex>(_onLoadManualCodex);
    on<LoadPowerBreakdown>(_onLoadPower);
  }

  Future<void> _onLoadMartialCodex(
    LoadMartialCodex event,
    Emitter<CodexState> emit,
  ) async {
    emit(const CodexLoading());
    try {
      final arts = await _apiService.getMartialArts();
      emit(MartialCodexLoaded(arts));
    } catch (e) {
      emit(const CodexError('武学图鉴加载失败，请重试'));
    }
  }

  Future<void> _onLoadManualCodex(
    LoadManualCodex event,
    Emitter<CodexState> emit,
  ) async {
    emit(const CodexLoading());
    try {
      final manuals = await _apiService.getManuals();
      emit(ManualCodexLoaded(manuals));
    } catch (e) {
      emit(const CodexError('秘籍图鉴加载失败，请重试'));
    }
  }

  Future<void> _onLoadPower(
    LoadPowerBreakdown event,
    Emitter<CodexState> emit,
  ) async {
    try {
      final power = await _apiService.getPower();
      emit(PowerBreakdownLoaded(power));
    } catch (e) {
      emit(const CodexError('战力构成加载失败，请重试'));
    }
  }
}
