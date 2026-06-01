import 'package:equatable/equatable.dart';

import '../../data/models/trial_model.dart';

/// 天劫状态基类
abstract class HeavenTrialState extends Equatable {
  const HeavenTrialState();

  @override
  List<Object?> get props => [];
}

/// 初始状态
class TrialInitial extends HeavenTrialState {
  const TrialInitial();
}

/// 加载中
class TrialLoading extends HeavenTrialState {
  const TrialLoading();
}

/// 天劫列表加载完成
class TrialsLoaded extends HeavenTrialState {
  final List<HeavenTrial> availableTrials;
  final HeavenTrial? activeTrial;
  final List<TrialHistory> trialHistory;
  final TrialStats? trialStats;

  const TrialsLoaded({
    this.availableTrials = const [],
    this.activeTrial,
    this.trialHistory = const [],
    this.trialStats,
  });

  @override
  List<Object?> get props => [availableTrials, activeTrial, trialHistory, trialStats];

  TrialsLoaded copyWith({
    List<HeavenTrial>? availableTrials,
    HeavenTrial? activeTrial,
    bool clearActiveTrial = false,
    List<TrialHistory>? trialHistory,
    TrialStats? trialStats,
  }) {
    return TrialsLoaded(
      availableTrials: availableTrials ?? this.availableTrials,
      activeTrial: clearActiveTrial ? null : (activeTrial ?? this.activeTrial),
      trialHistory: trialHistory ?? this.trialHistory,
      trialStats: trialStats ?? this.trialStats,
    );
  }
}

/// 进行中的天劫加载完成
class ActiveTrialLoaded extends HeavenTrialState {
  final HeavenTrial activeTrial;
  final Map<String, dynamic>? actionResult;

  const ActiveTrialLoaded({
    required this.activeTrial,
    this.actionResult,
  });

  @override
  List<Object?> get props => [activeTrial, actionResult];
}

/// 天劫行动执行完成
class TrialActionExecuted extends HeavenTrialState {
  final HeavenTrial trial;
  final Map<String, dynamic> event;
  final String action;

  const TrialActionExecuted({
    required this.trial,
    required this.event,
    required this.action,
  });

  @override
  List<Object?> get props => [trial, event, action];
}

/// 天劫完成（成功或失败）
class TrialCompleted extends HeavenTrialState {
  final String status; // 'success' or 'failed'
  final Map<String, dynamic>? rewards;

  const TrialCompleted({
    required this.status,
    this.rewards,
  });

  @override
  List<Object?> get props => [status, rewards];
}

/// 天劫错误
class TrialError extends HeavenTrialState {
  final String message;

  const TrialError(this.message);

  @override
  List<Object?> get props => [message];
}
