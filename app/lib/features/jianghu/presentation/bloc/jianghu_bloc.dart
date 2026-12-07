import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/services/jianghu_api_service.dart';
import 'jianghu_event.dart';
import 'jianghu_state.dart';

/// 江湖（放置武侠）模块 BLoC
///
/// 管理江湖主页数据加载、离线收益结算、进入副本、修炼武学、使用秘籍。
class JianghuBloc extends Bloc<JianghuEvent, JianghuState> {
  final JianghuApiService _apiService;

  JianghuBloc({required JianghuApiService apiService})
      : _apiService = apiService,
        super(const JianghuInitial()) {
    on<LoadJianghu>(_onLoad);
    on<SettleJianghu>(_onSettle);
    on<EnterDungeon>(_onEnterDungeon);
    on<TrainMartialArt>(_onTrain);
    on<UseManual>(_onUseManual);
  }

  /// 加载全部数据（并行请求）
  Future<void> _onLoad(LoadJianghu event, Emitter<JianghuState> emit) async {
    emit(const JianghuLoading());
    try {
      final results = await Future.wait<dynamic>([
        _apiService.getStatus(),
        _apiService.getMaps().catchError((Object e) => <JianghuMap>[]),
        _apiService
            .getMyMartialArts()
            .catchError((Object e) => <MartialArt>[]),
        _apiService.getMyManuals().catchError((Object e) => <OwnedManual>[]),
      ]);

      emit(JianghuLoaded(
        status: results[0] as JianghuStatus,
        maps: results[1] as List<JianghuMap>,
        martialArts: results[2] as List<MartialArt>,
        manuals: results[3] as List<OwnedManual>,
      ));
    } catch (e) {
      debugPrint('加载江湖数据失败: $e');
      emit(const JianghuError('加载江湖数据失败，请重试'));
    }
  }

  /// 结算离线收益
  Future<void> _onSettle(SettleJianghu event, Emitter<JianghuState> emit) async {
    final current = state;
    if (current is! JianghuLoaded) return;
    try {
      final result = await _apiService.settle();
      // 结算后状态里的修为会变，重新拉一次完整状态
      final status = await _apiService.getStatus();
      emit(JianghuSettled(
        previousData: current.copyWith(status: status),
        result: result,
      ));
    } catch (e) {
      debugPrint('结算失败: $e');
      emit(const JianghuError('结算失败，请重试'));
    }
  }

  /// 进入副本
  Future<void> _onEnterDungeon(
    EnterDungeon event,
    Emitter<JianghuState> emit,
  ) async {
    final current = state;
    if (current is! JianghuLoaded) return;
    try {
      final status = await _apiService.enterDungeon(event.dungeonId);
      emit(JianghuActionSuccess(
        previousData: current.copyWith(status: status),
        message: '已开始挑战',
      ));
    } catch (e) {
      debugPrint('进入副本失败: $e');
      emit(const JianghuError('进入副本失败'));
      emit(current);
    }
  }

  /// 修炼武学
  Future<void> _onTrain(
    TrainMartialArt event,
    Emitter<JianghuState> emit,
  ) async {
    final current = state;
    if (current is! JianghuLoaded) return;
    try {
      final result = await _apiService.train(event.skillId);
      final status = await _apiService.getStatus();
      final arts = await _apiService.getMyMartialArts();
      emit(JianghuActionSuccess(
        previousData: current.copyWith(status: status, martialArts: arts),
        message: '修炼成功，${result.level} 级',
      ));
    } catch (e) {
      debugPrint('修炼失败: $e');
      emit(const JianghuError('修炼失败'));
      emit(current);
    }
  }

  /// 使用秘籍
  Future<void> _onUseManual(
    UseManual event,
    Emitter<JianghuState> emit,
  ) async {
    final current = state;
    if (current is! JianghuLoaded) return;
    try {
      final result = await _apiService.useManual(event.manualId);
      final status = await _apiService.getStatus();
      final arts = await _apiService.getMyMartialArts();
      emit(JianghuActionSuccess(
        previousData: current.copyWith(status: status, martialArts: arts),
        message: result.alreadyOwned ? '该武学已习得' : '已习得 ${result.skillName}',
      ));
    } catch (e) {
      debugPrint('使用秘籍失败: $e');
      emit(const JianghuError('使用秘籍失败'));
      emit(current);
    }
  }
}
