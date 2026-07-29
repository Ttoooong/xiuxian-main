import 'dart:async';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:equatable/equatable.dart';
import '../../data/services/notification_api_service.dart';
import '../../../../core/network/ws_client.dart';

// ==================== Events ====================

sealed class NotificationEvent extends Equatable {
  const NotificationEvent();
  @override List<Object?> get props => [];
}

final class LoadNotifications extends NotificationEvent {
  final String? category;
  final bool refresh;
  const LoadNotifications({this.category, this.refresh = false});
  @override List<Object?> get props => [category, refresh];
}

final class LoadMoreNotifications extends NotificationEvent {
  final String? category;
  const LoadMoreNotifications({this.category});
  @override List<Object?> get props => [category];
}

final class MarkNotificationRead extends NotificationEvent {
  final String id;
  const MarkNotificationRead(this.id);
  @override List<Object?> get props => [id];
}

final class MarkAllNotificationsRead extends NotificationEvent {
  final String? category;
  const MarkAllNotificationsRead({this.category});
  @override List<Object?> get props => [category];
}

final class DeleteNotification extends NotificationEvent {
  final String id;
  const DeleteNotification(this.id);
  @override List<Object?> get props => [id];
}

final class SwitchNotificationCategory extends NotificationEvent {
  final String? category;
  const SwitchNotificationCategory(this.category);
  @override List<Object?> get props => [category];
}

final class WsNotificationReceived extends NotificationEvent {
  final Map<String, dynamic> data;
  const WsNotificationReceived(this.data);
  @override List<Object?> get props => [data];
}

final class RefreshUnreadCount extends NotificationEvent {
  const RefreshUnreadCount();
}

// ==================== State ====================

sealed class NotificationState extends Equatable {
  const NotificationState();
  @override List<Object?> get props => [];
}

final class NotificationInitial extends NotificationState {
  const NotificationInitial();
}

final class NotificationLoading extends NotificationState {
  const NotificationLoading();
}

final class NotificationLoaded extends NotificationState {
  final List<AppNotification> notifications;
  final bool hasMore;
  final bool loadingMore;
  final String? selectedCategory;
  final Map<String, int> unreadByCategory;
  final int totalUnread;

  const NotificationLoaded({
    required this.notifications, this.hasMore = true, this.loadingMore = false,
    this.selectedCategory, this.unreadByCategory = const {}, this.totalUnread = 0,
  });
  @override List<Object?> get props => [notifications, hasMore, loadingMore, selectedCategory, unreadByCategory, totalUnread];
}

final class NotificationError extends NotificationState {
  final String message;
  const NotificationError(this.message);
  @override List<Object?> get props => [message];
}

// ==================== Bloc ====================

class NotificationBloc extends Bloc<NotificationEvent, NotificationState> {
  final NotificationApiService _apiService;
  final WsClient _wsClient;
  StreamSubscription? _wsSub;
  int _currentOffset = 0;

  NotificationBloc({required NotificationApiService apiService, required WsClient wsClient})
      : _apiService = apiService,
        _wsClient = wsClient,
        super(const NotificationInitial()) {
    on<LoadNotifications>(_onLoad);
    on<LoadMoreNotifications>(_onLoadMore);
    on<MarkNotificationRead>(_onMarkRead);
    on<MarkAllNotificationsRead>(_onMarkAllRead);
    on<DeleteNotification>(_onDelete);
    on<SwitchNotificationCategory>(_onSwitchCategory);
    on<WsNotificationReceived>(_onWsReceived);
    on<RefreshUnreadCount>(_onRefreshUnread);
  }

  void startListening() {
    _wsSub?.cancel();
    _wsSub = _wsClient.events.listen((event) {
      if (event is NotificationReceived) {
        add(WsNotificationReceived(event.data));
      }
    });
  }

  @override
  Future<void> close() {
    _wsSub?.cancel();
    return super.close();
  }

  Future<void> _onLoad(LoadNotifications event, Emitter<NotificationState> emit) async {
    emit(const NotificationLoading());
    _currentOffset = 0;
    try {
      final result = await _apiService.getNotifications(
        limit: 50, offset: 0, category: event.category,
      );
      final unreadByCategory = await _apiService.getUnreadCountByCategory();
      emit(NotificationLoaded(
        notifications: result.notifications,
        selectedCategory: event.category,
        unreadByCategory: unreadByCategory,
        totalUnread: unreadByCategory['all'] ?? 0,
      ));
    } catch (e) {
      emit(NotificationError(e.toString()));
    }
  }

  Future<void> _onLoadMore(LoadMoreNotifications event, Emitter<NotificationState> emit) async {
    if (state is! NotificationLoaded) return;
    final current = state as NotificationLoaded;
    if (!current.hasMore || current.loadingMore) return;
    _currentOffset = current.notifications.length;
    emit(NotificationLoaded(
      notifications: current.notifications, hasMore: current.hasMore,
      loadingMore: true, selectedCategory: current.selectedCategory,
      unreadByCategory: current.unreadByCategory, totalUnread: current.totalUnread,
    ));
    try {
      final result = await _apiService.getNotifications(
        limit: 50, offset: _currentOffset, category: event.category,
      );
      if (result.notifications.isEmpty) {
        emit(NotificationLoaded(
          notifications: current.notifications, hasMore: false,
          selectedCategory: current.selectedCategory,
          unreadByCategory: current.unreadByCategory, totalUnread: current.totalUnread,
        ));
      } else {
        emit(NotificationLoaded(
          notifications: [...current.notifications, ...result.notifications],
          hasMore: result.notifications.length >= 50,
          selectedCategory: current.selectedCategory,
          unreadByCategory: current.unreadByCategory, totalUnread: current.totalUnread,
        ));
      }
    } catch (e) {
      emit(NotificationLoaded(
        notifications: current.notifications, hasMore: current.hasMore,
        loadingMore: false, selectedCategory: current.selectedCategory,
        unreadByCategory: current.unreadByCategory, totalUnread: current.totalUnread,
      ));
    }
  }

  Future<void> _onMarkRead(MarkNotificationRead event, Emitter<NotificationState> emit) async {
    try {
      await _apiService.markAsRead(event.id);
    } catch (_) {}
    // Update local state optimistically
    if (state is NotificationLoaded) {
      final current = state as NotificationLoaded;
      final updated = current.notifications.map((n) {
        if (n.id == event.id) return n.copyWith(isRead: true);
        return n;
      }).toList();
      emit(NotificationLoaded(
        notifications: updated,
        selectedCategory: current.selectedCategory,
        unreadByCategory: current.unreadByCategory,
        totalUnread: current.totalUnread,
      ));
    }
  }

  Future<void> _onMarkAllRead(MarkAllNotificationsRead event, Emitter<NotificationState> emit) async {
    try {
      await _apiService.markAllAsRead(category: event.category);
    } catch (_) {}
    if (state is NotificationLoaded) {
      final current = state as NotificationLoaded;
      final updated = current.notifications.map((n) => n.copyWith(isRead: true)).toList();
      // T2.10 修复：标记全部已读后，totalUnread 应清零
      final clearedUnread = <String, int>{
        for (final k in current.unreadByCategory.keys) k: 0,
      };
      emit(NotificationLoaded(
        notifications: updated,
        selectedCategory: current.selectedCategory,
        unreadByCategory: clearedUnread,
        totalUnread: 0,
      ));
    }
  }

  Future<void> _onDelete(DeleteNotification event, Emitter<NotificationState> emit) async {
    try {
      await _apiService.deleteNotification(event.id);
    } catch (_) {}
    if (state is NotificationLoaded) {
      final current = state as NotificationLoaded;
      final updated = current.notifications.where((n) => n.id != event.id).toList();
      emit(NotificationLoaded(
        notifications: updated,
        selectedCategory: current.selectedCategory,
        unreadByCategory: current.unreadByCategory,
        totalUnread: current.totalUnread,
      ));
    }
  }

  void _onSwitchCategory(SwitchNotificationCategory event, Emitter<NotificationState> emit) {
    add(LoadNotifications(category: event.category, refresh: true));
  }

  void _onWsReceived(WsNotificationReceived event, Emitter<NotificationState> emit) {
    // 实时推送新通知：先刷新列表和未读数
    add(const RefreshUnreadCount());
  }

  Future<void> _onRefreshUnread(RefreshUnreadCount event, Emitter<NotificationState> emit) async {
    try {
      final unreadByCategory = await _apiService.getUnreadCountByCategory();
      if (state is NotificationLoaded) {
        final current = state as NotificationLoaded;
        emit(NotificationLoaded(
          notifications: current.notifications,
          selectedCategory: current.selectedCategory,
          unreadByCategory: unreadByCategory,
          totalUnread: unreadByCategory['all'] ?? 0,
        ));
      }
    } catch (_) {}
  }
}