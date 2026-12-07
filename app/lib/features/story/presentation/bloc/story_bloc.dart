import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/services/story_api_service.dart';
import 'story_event.dart';
import 'story_state.dart';

/// 剧情 BLoC（Phase 3.3）
///
/// 管理 60 章主线推进与奇遇结算。
class StoryBloc extends Bloc<StoryEvent, StoryState> {
  final StoryApiService _apiService;

  StoryBloc({required StoryApiService apiService})
      : _apiService = apiService,
        super(const StoryInitial()) {
    on<LoadStoryChapters>(_onLoadChapters);
    on<LoadStoryNodes>(_onLoadNodes);
    on<AdvanceStory>(_onAdvance);
    on<LoadEncounters>(_onLoadEncounters);
    on<ChooseEncounterOption>(_onChooseEncounter);
  }

  Future<void> _onLoadChapters(
    LoadStoryChapters event,
    Emitter<StoryState> emit,
  ) async {
    emit(const StoryLoading());
    try {
      final chapters = await _apiService.getChapters();
      emit(StoryChaptersLoaded(chapters));
    } catch (e) {
      emit(const StoryError('章节加载失败，请重试'));
    }
  }

  Future<void> _onLoadNodes(
    LoadStoryNodes event,
    Emitter<StoryState> emit,
  ) async {
    try {
      final nodes = await _apiService.getStories(event.chapterId);
      emit(StoryNodesLoaded(chapterId: event.chapterId, nodes: nodes));
    } catch (e) {
      emit(const StoryError('剧情加载失败，请重试'));
    }
  }

  Future<void> _onAdvance(
    AdvanceStory event,
    Emitter<StoryState> emit,
  ) async {
    try {
      final result = await _apiService.advance(event.storyId, event.optionId);
      emit(StoryAdvanced(result));
    } catch (e) {
      emit(const StoryError('推进失败，请重试'));
    }
  }

  Future<void> _onLoadEncounters(
    LoadEncounters event,
    Emitter<StoryState> emit,
  ) async {
    try {
      final encounters = await _apiService.getEncounters();
      emit(EncountersLoaded(encounters));
    } catch (e) {
      emit(const StoryError('奇遇加载失败，请重试'));
    }
  }

  Future<void> _onChooseEncounter(
    ChooseEncounterOption event,
    Emitter<StoryState> emit,
  ) async {
    try {
      final outcome =
          await _apiService.chooseEncounter(event.encounterId, event.optionId);
      emit(EncounterResolved(outcome));
      final encounters = await _apiService.getEncounters();
      emit(EncountersLoaded(encounters));
    } catch (e) {
      emit(const StoryError('奇遇结算失败，请重试'));
    }
  }
}
