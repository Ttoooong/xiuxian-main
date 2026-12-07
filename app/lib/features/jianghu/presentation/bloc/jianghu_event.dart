import 'package:equatable/equatable.dart';

import '../../data/services/jianghu_api_service.dart';

/// 江湖事件
abstract class JianghuEvent extends Equatable {
  const JianghuEvent();

  @override
  List<Object?> get props => [];
}

/// 加载江湖总状态
class LoadJianghuStatus extends JianghuEvent {
  const LoadJianghuStatus();
}

/// 结算放置收益
class SettleJianghu extends JianghuEvent {
  const SettleJianghu();
}

/// 加载地图与副本
class LoadJianghuMaps extends JianghuEvent {
  const LoadJianghuMaps();
}

/// 进入副本
class EnterJianghuDungeon extends JianghuEvent {
  final String dungeonId;

  const EnterJianghuDungeon(this.dungeonId);

  @override
  List<Object?> get props => [dungeonId];
}

/// 加载我已习得的武学
class LoadMyMartialArts extends JianghuEvent {
  const LoadMyMartialArts();
}

/// 修炼武学
class TrainMartialArt extends JianghuEvent {
  final String skillId;

  const TrainMartialArt(this.skillId);

  @override
  List<Object?> get props => [skillId];
}

/// 加载我拥有的秘籍
class LoadMyManuals extends JianghuEvent {
  const LoadMyManuals();
}

/// 使用秘籍
class UseJianghuManual extends JianghuEvent {
  final String manualId;

  const UseJianghuManual(this.manualId);

  @override
  List<Object?> get props => [manualId];
}
