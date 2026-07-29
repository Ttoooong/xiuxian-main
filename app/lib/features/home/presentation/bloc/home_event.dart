import 'package:equatable/equatable.dart';

/// 首页事件基类
abstract class HomeEvent extends Equatable {
  const HomeEvent();

  @override
  List<Object?> get props => [];
}

/// 加载首页数据
class LoadHomeData extends HomeEvent {
  const LoadHomeData();
}

/// 刷新首页数据（下拉刷新）
class RefreshHomeData extends HomeEvent {
  const RefreshHomeData();
}

/// 加载货币（铜钱/银两/金锭）
class LoadCurrency extends HomeEvent {
  const LoadCurrency();
}

/// 签到
class DoCheckIn extends HomeEvent {
  const DoCheckIn();
}

/// 提交反馈
class SubmitFeedback extends HomeEvent {
  final String content;
  final String type;

  const SubmitFeedback({required this.content, this.type = 'suggestion'});

  @override
  List<Object?> get props => [content, type];
}
