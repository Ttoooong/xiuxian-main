import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_state.dart';
import '../../../notification/data/services/notification_api_service.dart';
import '../../../realm/data/services/realm_api_service.dart';
import 'home_event.dart';
import 'home_state.dart';

/// 首页 BLoC
///
/// 聚合来自多个来源的首页数据：用户信息（AuthBloc）、通知数量、境界突破状态等。
class HomeBloc extends Bloc<HomeEvent, HomeState> {
  final AuthBloc _authBloc;
  final NotificationApiService _notificationApiService;
  final RealmApiService _realmApiService;

  HomeBloc({
    required AuthBloc authBloc,
    required NotificationApiService notificationApiService,
    required RealmApiService realmApiService,
  })  : _authBloc = authBloc,
        _notificationApiService = notificationApiService,
        _realmApiService = realmApiService,
        super(const HomeInitial()) {
    on<LoadHomeData>(_onLoadHomeData);
    on<RefreshHomeData>(_onRefreshHomeData);
  }

  /// 加载首页数据
  Future<void> _onLoadHomeData(
    LoadHomeData event,
    Emitter<HomeState> emit,
  ) async {
    emit(const HomeLoading());

    try {
      final homeData = await _aggregateHomeData();
      emit(homeData);
    } catch (e) {
      emit(const HomeError('加载首页数据失败，请下拉刷新'));
    }
  }

  /// 刷新首页数据
  Future<void> _onRefreshHomeData(
    RefreshHomeData event,
    Emitter<HomeState> emit,
  ) async {
    // 刷新时保留当前数据，不显示全屏 loading
    final currentState = state;

    try {
      final homeData = await _aggregateHomeData();
      emit(homeData);
    } catch (e) {
      // 刷新失败时，如果有旧数据则保留，否则显示错误
      if (currentState is HomeLoaded) {
        emit(currentState);
      } else {
        emit(const HomeError('加载首页数据失败，请下拉刷新'));
      }
    }
  }

  /// 聚合首页所需的所有数据
  Future<HomeLoaded> _aggregateHomeData() async {
    // 从 AuthBloc 获取当前用户信息
    final authState = _authBloc.state;
    UserModel? user;
    if (authState is AuthAuthenticated) {
      user = authState.user;
    }

    // 并行加载其他数据
    int notificationCount = 0;
    BreakthroughStatus? breakthroughStatus;
    final notificationFuture = _notificationApiService.getUnreadCount()
        .then((count) => notificationCount = count)
        .catchError((e) { debugPrint('加载通知数失败: $e'); });
    final breakthroughFuture = _realmApiService.getBreakthroughStatus()
        .then((status) => breakthroughStatus = status)
        .catchError((e) { debugPrint('加载突破状态失败: $e'); });
    await Future.wait([notificationFuture, breakthroughFuture]);

    return HomeLoaded(
      user: user,
      trueQi: user?.trueQi ?? 0,
      realm: user?.realm,
      dailySteps: user?.dailySteps ?? 0,
      totalSteps: user?.totalSteps ?? 0,
      notificationCount: notificationCount,
      breakthroughStatus: breakthroughStatus,
    );
  }
}
