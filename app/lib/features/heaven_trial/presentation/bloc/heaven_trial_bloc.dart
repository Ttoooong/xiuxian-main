import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/models/trial_model.dart';
import '../../data/services/heaven_trial_api_service.dart';
import 'heaven_trial_event.dart';
import 'heaven_trial_state.dart';

/// 天劫 BLoC
///
/// 管理天劫相关的所有状态：可用天劫、进行中天劫、天劫历史、
/// 渡劫行动执行、跳过天劫等。
class HeavenTrialBloc extends Bloc<HeavenTrialEvent, HeavenTrialState> {
  final HeavenTrialApiService _trialApiService;

  HeavenTrialBloc({
    required HeavenTrialApiService trialApiService,
  })  : _trialApiService = trialApiService,
        super(const TrialInitial()) {
    on<LoadTrials>(_onLoadTrials);
    on<CreateTrial>(_onCreateTrial);
    on<StartTrial>(_onStartTrial);
    on<ExecuteAction>(_onExecuteAction);
    on<SkipTrial>(_onSkipTrial);
    on<LoadTrialHistory>(_onLoadTrialHistory);
  }

  /// 加载所有天劫数据
  Future<void> _onLoadTrials(
    LoadTrials event,
    Emitter<HeavenTrialState> emit,
  ) async {
    emit(const TrialLoading());

    try {
      final results = await Future.wait([
        _trialApiService.getAvailableTrials(),
        _trialApiService.getActiveTrial(),
        _trialApiService.getTrialHistory(limit: 10),
        _trialApiService.getTrialStats(),
      ]);

      emit(TrialsLoaded(
        availableTrials: results[0] as List<HeavenTrial>,
        activeTrial: results[1] as HeavenTrial?,
        trialHistory: results[2] as List<TrialHistory>,
        trialStats: results[3] as TrialStats,
      ));
    } catch (e) {
      emit(TrialError(e.toString()));
    }
  }

  /// 创建天劫
  Future<void> _onCreateTrial(
    CreateTrial event,
    Emitter<HeavenTrialState> emit,
  ) async {
    try {
      final result = await _trialApiService.createTrial(event.trialTypeId);
      if (result['code'] == 0) {
        // 创建成功后自动开始渡劫
        final trialId = result['data']['id'] as String;
        await _trialApiService.startTrial(trialId);
        // 重新加载数据
        add(const LoadTrials());
      } else {
        emit(TrialError(result['message'] ?? '创建天劫失败'));
      }
    } catch (e) {
      emit(TrialError('创建天劫失败: $e'));
    }
  }

  /// 开始渡劫
  Future<void> _onStartTrial(
    StartTrial event,
    Emitter<HeavenTrialState> emit,
  ) async {
    try {
      final result = await _trialApiService.startTrial(event.trialId);
      if (result['code'] == 0) {
        // 重新加载数据
        add(const LoadTrials());
      } else {
        emit(TrialError(result['message'] ?? '开始渡劫失败'));
      }
    } catch (e) {
      emit(TrialError('开始渡劫失败: $e'));
    }
  }

  /// 执行天劫行动
  Future<void> _onExecuteAction(
    ExecuteAction event,
    Emitter<HeavenTrialState> emit,
  ) async {
    try {
      final result = await _trialApiService.executeAction(
        event.trialId,
        event.action,
      );

      if (result.isNotEmpty) {
        final data = result['data'] as Map<String, dynamic>?;
        final eventData = data?['event'] as Map<String, dynamic>? ?? {};
        final trialData = data?['trial'] as Map<String, dynamic>?;

        if (trialData != null) {
          final trial = HeavenTrial.fromJson(trialData);
          final status = trialData['status'] as String?;

          // 检查天劫是否结束
          if (status == 'success' || status == 'failed') {
            emit(TrialCompleted(
              status: status!,
              rewards: data?['rewards'] as Map<String, dynamic>?,
            ));
          } else {
            emit(TrialActionExecuted(
              trial: trial,
              event: eventData,
              action: event.action,
            ));
          }
        }
      }
    } catch (e) {
      emit(TrialError('执行失败: $e'));
    }
  }

  /// 跳过天劫
  Future<void> _onSkipTrial(
    SkipTrial event,
    Emitter<HeavenTrialState> emit,
  ) async {
    try {
      final result = await _trialApiService.skipTrial(
        event.trialId,
        copperCost: event.copperCost,
      );

      final data = result['data'];
      final status = data?['status'] as String? ?? 'skipped';
      final rewards = data?['rewards'] as Map<String, dynamic>?;
      emit(TrialCompleted(status: status, rewards: rewards));
      add(const LoadTrials());
    } catch (e) {
      emit(TrialError('跳过失败: $e'));
    }
  }

  /// 加载天劫历史
  Future<void> _onLoadTrialHistory(
    LoadTrialHistory event,
    Emitter<HeavenTrialState> emit,
  ) async {
    try {
      final history = await _trialApiService.getTrialHistory(limit: event.limit);
      final currentState = state;

      if (currentState is TrialsLoaded) {
        emit(currentState.copyWith(trialHistory: history));
      } else {
        emit(TrialsLoaded(trialHistory: history));
      }
    } catch (e) {
      emit(TrialError('加载历史失败: $e'));
    }
  }
}
