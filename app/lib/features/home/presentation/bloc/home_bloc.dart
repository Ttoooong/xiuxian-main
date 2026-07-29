import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../auth/data/models/user_model.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_state.dart';
import '../../../../core/network/api_client.dart';
import '../../../item/data/services/item_api_service.dart';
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
  final ItemApiService _itemApiService;
  final ApiClient _apiClient;

  HomeBloc({
    required AuthBloc authBloc,
    required NotificationApiService notificationApiService,
    required RealmApiService realmApiService,
    required ItemApiService itemApiService,
    required ApiClient apiClient,
  })  : _authBloc = authBloc,
        _notificationApiService = notificationApiService,
        _realmApiService = realmApiService,
        _itemApiService = itemApiService,
        _apiClient = apiClient,
        super(const HomeInitial()) {
    on<LoadHomeData>(_onLoadHomeData);
    on<RefreshHomeData>(_onRefreshHomeData);
    on<LoadCurrency>(_onLoadCurrency);
    on<DoCheckIn>(_onDoCheckIn);
    on<SubmitFeedback>(_onSubmitFeedback);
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

  /// 加载货币
  Future<void> _onLoadCurrency(
    LoadCurrency event,
    Emitter<HomeState> emit,
  ) async {
    if (state is! HomeLoaded) return;
    final current = state as HomeLoaded;

    try {
      UserModel? user;
      final authState = _authBloc.state;
      if (authState is AuthAuthenticated) {
        user = authState.user;
      }
      final currencyData = await _itemApiService.getCurrency();
      emit(current.copyWith(
        copper: (currencyData['copper'] as num?)?.toInt() ?? current.copper,
        silver: (currencyData['silver'] as num?)?.toInt() ?? current.silver,
        gold: (currencyData['gold'] as num?)?.toInt() ?? current.gold,
        checkedIn: user?.checkedIn ?? current.checkedIn,
      ));
    } catch (e) {
      debugPrint('加载货币失败: $e');
    }
  }

  /// 签到
  Future<void> _onDoCheckIn(
    DoCheckIn event,
    Emitter<HomeState> emit,
  ) async {
    if (state is! HomeLoaded) return;
    final current = state as HomeLoaded;
    if (current.isCheckingIn || current.checkedIn) return;

    emit(current.copyWith(isCheckingIn: true));
    try {
      final result = await _itemApiService.checkin();
      final success = result['code'] == 0;
      final newCheckedIn = result['checked_in'] as bool? ?? true;
      emit(current.copyWith(
        isCheckingIn: false,
        checkedIn: newCheckedIn,
        lastFeedbackMessage:
            success ? '签到成功' : (result['message'] as String? ?? '签到失败'),
      ));
    } catch (e) {
      emit(current.copyWith(
        isCheckingIn: false,
        lastFeedbackMessage: '签到失败: $e',
      ));
    }
  }

  /// 提交反馈
  Future<void> _onSubmitFeedback(
    SubmitFeedback event,
    Emitter<HomeState> emit,
  ) async {
    if (state is! HomeLoaded) return;
    final current = state as HomeLoaded;
    if (current.feedbackSubmitting) return;

    emit(current.copyWith(feedbackSubmitting: true));
    try {
      final response = await _apiClient.post('/feedback', data: {
        'content': event.content,
        'type': event.type,
      });
      final msg = response.data['message'] as String? ?? '反馈已提交，感谢您的建议！';
      emit(current.copyWith(
        feedbackSubmitting: false,
        lastFeedbackMessage: msg,
      ));
    } catch (e) {
      emit(current.copyWith(
        feedbackSubmitting: false,
        lastFeedbackMessage: '反馈提交失败: $e',
      ));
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
        .then<int>((count) {
      notificationCount = count;
      return count;
    }).catchError((e) {
      debugPrint('加载通知数失败: $e');
      return 0;
    });
    final breakthroughFuture = _realmApiService.getBreakthroughStatus()
        .then<BreakthroughStatus?>((status) {
      breakthroughStatus = status;
      return status;
    }).catchError((e) {
      debugPrint('加载突破状态失败: $e');
      return null;
    });
    await Future.wait([notificationFuture, breakthroughFuture]);

    return HomeLoaded(
      user: user,
      trueQi: user?.trueQi ?? 0,
      realm: user?.realm,
      dailySteps: user?.dailySteps ?? 0,
      totalSteps: user?.totalSteps ?? 0,
      notificationCount: notificationCount,
      breakthroughStatus: breakthroughStatus,
      copper: user?.copper ?? 0,
      silver: user?.silver ?? 0,
      gold: user?.gold ?? 0,
      checkedIn: user?.checkedIn ?? false,
    );
  }
}
