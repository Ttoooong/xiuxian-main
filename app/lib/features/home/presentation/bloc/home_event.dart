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
