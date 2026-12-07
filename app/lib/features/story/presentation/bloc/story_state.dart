import 'package:equatable/equatable.dart';

import '../../data/services/story_api_service.dart';

/// 剧情状态
abstract class StoryState extends Equatable {
  const StoryState();

  @override
  List<Object?> get props => [];
}

/// 初始
class StoryInitial extends StoryState {
  const StoryInitial();
}

/// 加载中
class StoryLoading extends StoryState {
  const StoryLoading();
}

/// 章节列表加载完成
class StoryChaptersLoaded extends StoryState {
  final List<StoryChapter> chapters;

  const StoryChaptersLoaded(this.chapters);

  @override
  List<Object?> get props => [chapters];
}

/// 剧情节点加载完成
class StoryNodesLoaded extends StoryState {
  final String chapterId;
  final List<StoryNode> nodes;

  const StoryNodesLoaded({required this.chapterId, required this.nodes});

  @override
  List<Object?> get props => [chapterId, nodes];
}

/// 剧情推进结果
class StoryAdvanced extends StoryState {
  final StoryAdvanceResult result;

  const StoryAdvanced(this.result);

  @override
  List<Object?> get props => [result];
}

/// 奇遇图鉴加载完成
class EncountersLoaded extends StoryState {
  final List<EncounterEntry> encounters;

  const EncountersLoaded(this.encounters);

  @override
  List<Object?> get props => [encounters];
}

/// 奇遇结算结果
class EncounterResolved extends StoryState {
  final EncounterOutcome outcome;

  const EncounterResolved(this.outcome);

  @override
  List<Object?> get props => [outcome];
}

/// 错误
class StoryError extends StoryState {
  final String message;

  const StoryError(this.message);

  @override
  List<Object?> get props => [message];
}
