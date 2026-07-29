import 'package:equatable/equatable.dart';

import '../../../auth/data/models/user_model.dart';
import '../../../realm/data/services/realm_api_service.dart';

/// 首页状态基类
abstract class HomeState extends Equatable {
  const HomeState();

  @override
  List<Object?> get props => [];
}

/// 初始状态
class HomeInitial extends HomeState {
  const HomeInitial();
}

/// 加载中
class HomeLoading extends HomeState {
  const HomeLoading();
}

/// 加载成功
class HomeLoaded extends HomeState {
  final UserModel? user;
  final int trueQi;
  final RealmModel? realm;
  final int dailySteps;
  final int totalSteps;
  final int notificationCount;
  final BreakthroughStatus? breakthroughStatus;
  final int copper;
  final int silver;
  final int gold;
  final bool checkedIn;
  final bool isCheckingIn;
  final bool feedbackSubmitting;
  final String? lastFeedbackMessage;

  const HomeLoaded({
    this.user,
    this.trueQi = 0,
    this.realm,
    this.dailySteps = 0,
    this.totalSteps = 0,
    this.notificationCount = 0,
    this.breakthroughStatus,
    this.copper = 0,
    this.silver = 0,
    this.gold = 0,
    this.checkedIn = false,
    this.isCheckingIn = false,
    this.feedbackSubmitting = false,
    this.lastFeedbackMessage,
  });

  @override
  List<Object?> get props => [
        user,
        trueQi,
        realm,
        dailySteps,
        totalSteps,
        notificationCount,
        breakthroughStatus,
        copper,
        silver,
        gold,
        checkedIn,
        isCheckingIn,
        feedbackSubmitting,
        lastFeedbackMessage,
      ];

  /// 从现有状态创建副本并更新部分字段
  HomeLoaded copyWith({
    UserModel? user,
    int? trueQi,
    RealmModel? realm,
    int? dailySteps,
    int? totalSteps,
    int? notificationCount,
    BreakthroughStatus? breakthroughStatus,
    int? copper,
    int? silver,
    int? gold,
    bool? checkedIn,
    bool? isCheckingIn,
    bool? feedbackSubmitting,
    String? lastFeedbackMessage,
  }) {
    return HomeLoaded(
      user: user ?? this.user,
      trueQi: trueQi ?? this.trueQi,
      realm: realm ?? this.realm,
      dailySteps: dailySteps ?? this.dailySteps,
      totalSteps: totalSteps ?? this.totalSteps,
      notificationCount: notificationCount ?? this.notificationCount,
      breakthroughStatus: breakthroughStatus ?? this.breakthroughStatus,
      copper: copper ?? this.copper,
      silver: silver ?? this.silver,
      gold: gold ?? this.gold,
      checkedIn: checkedIn ?? this.checkedIn,
      isCheckingIn: isCheckingIn ?? this.isCheckingIn,
      feedbackSubmitting: feedbackSubmitting ?? this.feedbackSubmitting,
      lastFeedbackMessage: lastFeedbackMessage ?? this.lastFeedbackMessage,
    );
  }
}

/// 加载失败
class HomeError extends HomeState {
  final String message;

  const HomeError(this.message);

  @override
  List<Object?> get props => [message];
}
