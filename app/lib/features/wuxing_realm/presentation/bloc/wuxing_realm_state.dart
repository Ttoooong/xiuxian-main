import 'package:equatable/equatable.dart';

import '../../data/services/wuxing_realm_api_service.dart';

/// 武侠境界状态
abstract class WuxingRealmState extends Equatable {
  const WuxingRealmState();

  @override
  List<Object?> get props => [];
}

/// 初始
class WuxingRealmInitial extends WuxingRealmState {
  const WuxingRealmInitial();
}

/// 加载中
class WuxingRealmLoading extends WuxingRealmState {
  const WuxingRealmLoading();
}

/// 加载完成
class WuxingRealmLoaded extends WuxingRealmState {
  final WuxingRealmInfo info;
  final List<WuxingRealmTier> tiers;
  final List<BreakthroughRecord> history;

  const WuxingRealmLoaded({
    required this.info,
    required this.tiers,
    required this.history,
  });

  @override
  List<Object?> get props => [info, tiers, history];
}

/// 突破结果
class WuxingRealmBreakthroughDone extends WuxingRealmState {
  final BreakthroughOutcome outcome;
  final WuxingRealmLoaded previous;

  const WuxingRealmBreakthroughDone({
    required this.outcome,
    required this.previous,
  });

  @override
  List<Object?> get props => [outcome, previous];
}

/// 错误
class WuxingRealmError extends WuxingRealmState {
  final String message;

  const WuxingRealmError(this.message);

  @override
  List<Object?> get props => [message];
}
