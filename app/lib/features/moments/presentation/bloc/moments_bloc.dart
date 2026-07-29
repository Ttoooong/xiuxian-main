import 'dart:async';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:equatable/equatable.dart';
import '../../data/services/moments_api_service.dart';
import '../../../../core/network/ws_client.dart';

// ==================== Events ====================

sealed class MomentsEvent extends Equatable {
  const MomentsEvent();
  @override List<Object?> get props => [];
}

final class LoadMoments extends MomentsEvent {
  const LoadMoments();
}

final class LoadMoreMoments extends MomentsEvent {
  const LoadMoreMoments();
}

final class ToggleLike extends MomentsEvent {
  final String postId;
  final bool liked;
  const ToggleLike({required this.postId, required this.liked});
  @override List<Object?> get props => [postId, liked];
}

final class DeletePost extends MomentsEvent {
  final String postId;
  const DeletePost(this.postId);
  @override List<Object?> get props => [postId];
}

final class WsPostCreated extends MomentsEvent {
  final Map<String, dynamic> data;
  const WsPostCreated(this.data);
  @override List<Object?> get props => [data];
}

final class WsPostLiked extends MomentsEvent {
  final String postId;
  final String userId;
  const WsPostLiked({required this.postId, required this.userId});
  @override List<Object?> get props => [postId, userId];
}

final class WsPostCommented extends MomentsEvent {
  final String postId;
  final Map<String, dynamic> comment;
  const WsPostCommented({required this.postId, required this.comment});
  @override List<Object?> get props => [postId, comment];
}

// ==================== State ====================

sealed class MomentsState extends Equatable {
  const MomentsState();
  @override List<Object?> get props => [];
}

final class MomentsInitial extends MomentsState {
  const MomentsInitial();
}

final class MomentsLoading extends MomentsState {
  const MomentsLoading();
}

final class MomentsLoaded extends MomentsState {
  final List<Post> posts;
  final bool hasMore;
  final bool loadingMore;
  const MomentsLoaded({required this.posts, this.hasMore = true, this.loadingMore = false});
  @override List<Object?> get props => [posts, hasMore, loadingMore];
}

final class MomentsError extends MomentsState {
  final String message;
  const MomentsError(this.message);
  @override List<Object?> get props => [message];
}

// ==================== Bloc ====================

class MomentsBloc extends Bloc<MomentsEvent, MomentsState> {
  final MomentsApiService _apiService;
  final WsClient _wsClient;
  StreamSubscription? _wsSub;

  MomentsBloc({required MomentsApiService apiService, required WsClient wsClient})
      : _apiService = apiService,
        _wsClient = wsClient,
        super(const MomentsInitial()) {
    on<LoadMoments>(_onLoad);
    on<LoadMoreMoments>(_onLoadMore);
    on<ToggleLike>(_onToggleLike);
    on<DeletePost>(_onDelete);
    on<WsPostCreated>(_onWsCreated);
    on<WsPostLiked>(_onWsLiked);
    on<WsPostCommented>(_onWsCommented);
  }

  void startListening() {
    _wsSub?.cancel();
    _wsSub = _wsClient.events.listen((event) {
      if (event is MomentsPostCreated) {
        add(WsPostCreated(event.data));
      } else if (event is MomentsPostLiked) {
        add(WsPostLiked(postId: event.postId, userId: event.userId));
      } else if (event is MomentsPostCommented) {
        add(WsPostCommented(postId: event.postId, comment: event.comment));
      }
    });
  }

  @override
  Future<void> close() {
    _wsSub?.cancel();
    return super.close();
  }

  Future<void> _onLoad(LoadMoments event, Emitter<MomentsState> emit) async {
    emit(const MomentsLoading());
    try {
      final posts = await _apiService.getFeed(limit: 20, offset: 0);
      emit(MomentsLoaded(posts: posts, hasMore: posts.length >= 20));
    } catch (e) {
      emit(MomentsError(e.toString()));
    }
  }

  Future<void> _onLoadMore(LoadMoreMoments event, Emitter<MomentsState> emit) async {
    if (state is! MomentsLoaded) return;
    final current = state as MomentsLoaded;
    if (!current.hasMore || current.loadingMore) return;
    emit(MomentsLoaded(posts: current.posts, hasMore: current.hasMore, loadingMore: true));
    try {
      final posts = await _apiService.getFeed(limit: 20, offset: current.posts.length);
      if (posts.isEmpty) {
        emit(MomentsLoaded(posts: current.posts, hasMore: false));
      } else {
        emit(MomentsLoaded(posts: [...current.posts, ...posts], hasMore: posts.length >= 20));
      }
    } catch (e) {
      emit(MomentsLoaded(posts: current.posts, hasMore: current.hasMore));
    }
  }

  Future<void> _onToggleLike(ToggleLike event, Emitter<MomentsState> emit) async {
    if (state is! MomentsLoaded) return;
    final current = state as MomentsLoaded;
    // Optimistic update
    final updated = current.posts.map((p) {
      if (p.id == event.postId) {
        return p.copyWith(
          liked: !event.liked,
          likeCount: event.liked ? p.likeCount - 1 : p.likeCount + 1,
        );
      }
      return p;
    }).toList();
    emit(MomentsLoaded(posts: updated, hasMore: current.hasMore));

    try {
      if (event.liked) {
        await _apiService.unlikePost(event.postId);
      } else {
        await _apiService.likePost(event.postId);
      }
    } catch (e) {
      // rollback
      emit(MomentsLoaded(posts: current.posts, hasMore: current.hasMore));
    }
  }

  Future<void> _onDelete(DeletePost event, Emitter<MomentsState> emit) async {
    if (state is! MomentsLoaded) return;
    final current = state as MomentsLoaded;
    try {
      await _apiService.deletePost(event.postId);
      emit(MomentsLoaded(posts: current.posts.where((p) => p.id != event.postId).toList(), hasMore: current.hasMore));
    } catch (e) {
      emit(MomentsLoaded(posts: current.posts, hasMore: current.hasMore));
    }
  }

  void _onWsCreated(WsPostCreated event, Emitter<MomentsState> emit) {
    if (state is! MomentsLoaded) return;
    final current = state as MomentsLoaded;
    final post = Post.fromJson(Map<String, dynamic>.from(event.data['post'] ?? {}));
    emit(MomentsLoaded(posts: [post, ...current.posts], hasMore: current.hasMore));
  }

  void _onWsLiked(WsPostLiked event, Emitter<MomentsState> emit) {
    if (state is! MomentsLoaded) return;
    final current = state as MomentsLoaded;
    final updated = current.posts.map((p) {
      if (p.id == event.postId) return p.copyWith(likeCount: p.likeCount + 1);
      return p;
    }).toList();
    emit(MomentsLoaded(posts: updated, hasMore: current.hasMore));
  }

  void _onWsCommented(WsPostCommented event, Emitter<MomentsState> emit) {
    if (state is! MomentsLoaded) return;
    final current = state as MomentsLoaded;
    final updated = current.posts.map((p) {
      if (p.id == event.postId) return p.copyWith(commentCount: p.commentCount + 1);
      return p;
    }).toList();
    emit(MomentsLoaded(posts: updated, hasMore: current.hasMore));
  }
}