import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/services/jianghu_api_service.dart';
import 'jianghu_event.dart';
import 'jianghu_state.dart';

/// 江湖 BLoC（Phase 1）
///
/// 管理放置结算、副本挑战、武学修炼与秘籍研习。
class JianghuBloc extends Bloc<JianghuEvent, JianghuState> {
  final JianghuApiService _apiService;

  JianghuBloc({required JianghuApiService apiService})
      : _apiService = apiService,
        super(const JianghuInitial()) {
    on<LoadJianghuStatus>(_onLoadStatus);
    on<SettleJianghu>(_onSettle);
    on<LoadJianghuMaps>(_onLoadMaps);
    on<EnterJianghuDungeon>(_onEnterDungeon);
    on<LoadMyMartialArts>(_onLoadMartialArts);
    on<TrainMartialArt>(_onTrain);
    on<LoadMyManuals>(_onLoadManuals);
    on<UseJianghuManual>(_onUseManual);
  }

  Future<void> _onLoadStatus(
    LoadJianghuStatus event,
    Emitter<JianghuState> emit,
  ) async {
    emit(const JianghuLoading());
    try {
      final status = await _apiService.getStatus();
      emit(JianghuStatusLoaded(status));
    } catch (e) {
      emit(const JianghuError('江湖状态加载失败，请重试'));
    }
  }

  Future<void> _onSettle(
    SettleJianghu event,
    Emitter<JianghuState> emit,
  ) async {
    try {
      await _apiService.settle();
      // 结算后刷新总状态（修为/战力会变）
      final status = await _apiService.getStatus();
      emit(JianghuStatusLoaded(status));
    } catch (e) {
      emit(const JianghuError('结算失败，请重试'));
    }
  }

  Future<void> _onLoadMaps(
    LoadJianghuMaps event,
    Emitter<JianghuState> emit,
  ) async {
    try {
      final maps = await _apiService.getMaps();
      emit(JianghuMapsLoaded(maps));
    } catch (e) {
      emit(const JianghuError('地图加载失败，请重试'));
    }
  }

  Future<void> _onEnterDungeon(
    EnterJianghuDungeon event,
    Emitter<JianghuState> emit,
  ) async {
    try {
      final result = await _apiService.enterDungeon(event.dungeonId);
      emit(DungeonRunFinished(result));
      // 战斗消耗修为/掉落会改变总状态
      final status = await _apiService.getStatus();
      emit(JianghuStatusLoaded(status));
    } catch (e) {
      emit(const JianghuError('挑战失败，请重试'));
    }
  }

  Future<void> _onLoadMartialArts(
    LoadMyMartialArts event,
    Emitter<JianghuState> emit,
  ) async {
    try {
      final arts = await _apiService.getMyMartialArts();
      emit(MyMartialArtsLoaded(arts));
    } catch (e) {
      emit(const JianghuError('武学加载失败，请重试'));
    }
  }

  Future<void> _onTrain(
    TrainMartialArt event,
    Emitter<JianghuState> emit,
  ) async {
    try {
      final result = await _apiService.train(event.skillId);
      emit(MartialArtTrained(result));
      final arts = await _apiService.getMyMartialArts();
      emit(MyMartialArtsLoaded(arts));
    } catch (e) {
      emit(const JianghuError('修炼失败，请重试'));
    }
  }

  Future<void> _onLoadManuals(
    LoadMyManuals event,
    Emitter<JianghuState> emit,
  ) async {
    try {
      final manuals = await _apiService.getMyManuals();
      emit(MyManualsLoaded(manuals));
    } catch (e) {
      emit(const JianghuError('秘籍加载失败，请重试'));
    }
  }

  Future<void> _onUseManual(
    UseJianghuManual event,
    Emitter<JianghuState> emit,
  ) async {
    try {
      final result = await _apiService.useManual(event.manualId);
      emit(JianghuManualUsed(result));
      final manuals = await _apiService.getMyManuals();
      emit(MyManualsLoaded(manuals));
    } catch (e) {
      emit(const JianghuError('研习失败，请重试'));
    }
  }
}
