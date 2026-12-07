import 'package:equatable/equatable.dart';

import '../../data/services/story_api_service.dart';

/// 剧情事件
abstract class StoryEvent extends Equatable {
  const StoryEvent();

  @override
  List<Object?> get props => [];
}

/// 加载章节列表
class LoadStoryChapters extends StoryEvent {
  const LoadStoryChapters();
}

/// 加载某章的剧情节点
class LoadStoryNodes extends StoryEvent {
  final String chapterId;

  const LoadStoryNodes(this.chapterId);

  @override
  List<Object?> get props => [chapterId];
}

/// 推进剧情
class AdvanceStory extends StoryEvent {
  final String storyId;
  final String optionId;

  const AdvanceStory(this.storyId, this.optionId);

  @override
  List<Object?> get props => [storyId, optionId];
}

/// 加载奇遇图鉴
class LoadEncounters extends StoryEvent {
  const LoadEncounters();
}

/// 选择奇遇选项
class ChooseEncounterOption extends StoryEvent {
  final String encounterId;
  final String optionId;

  const ChooseEncounterOption(this.encounterId, this.optionId);

  @override
  List<Object?> get props => [encounterId, optionId];
}
