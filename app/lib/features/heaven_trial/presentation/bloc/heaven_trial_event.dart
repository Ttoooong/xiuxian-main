import 'package:equatable/equatable.dart';

/// 天劫事件基类
abstract class HeavenTrialEvent extends Equatable {
  const HeavenTrialEvent();

  @override
  List<Object?> get props => [];
}

/// 加载天劫数据（可用天劫 + 进行中 + 历史）
class LoadTrials extends HeavenTrialEvent {
  const LoadTrials();
}

/// 创建天劫
class CreateTrial extends HeavenTrialEvent {
  final String trialTypeId;

  const CreateTrial(this.trialTypeId);

  @override
  List<Object?> get props => [trialTypeId];
}

/// 开始渡劫
class StartTrial extends HeavenTrialEvent {
  final String trialId;

  const StartTrial(this.trialId);

  @override
  List<Object?> get props => [trialId];
}

/// 执行天劫行动
class ExecuteAction extends HeavenTrialEvent {
  final String trialId;
  final String action;

  const ExecuteAction(this.trialId, this.action);

  @override
  List<Object?> get props => [trialId, action];
}

/// 跳过天劫
class SkipTrial extends HeavenTrialEvent {
  final String trialId;
  final int copperCost;

  const SkipTrial(this.trialId, {this.copperCost = 2000});

  @override
  List<Object?> get props => [trialId, copperCost];
}

/// 加载天劫历史
class LoadTrialHistory extends HeavenTrialEvent {
  final int limit;

  const LoadTrialHistory({this.limit = 10});

  @override
  List<Object?> get props => [limit];
}
