import 'package:equatable/equatable.dart';

/// 江湖模块事件基类
abstract class JianghuEvent extends Equatable {
  const JianghuEvent();

  @override
  List<Object?> get props => [];
}

/// 加载江湖主页数据（状态 + 地图 + 武学 + 秘籍）
class LoadJianghu extends JianghuEvent {
  const LoadJianghu();
}

/// 单独结算离线收益
class SettleJianghu extends JianghuEvent {
  const SettleJianghu();
}

/// 进入副本
class EnterDungeon extends JianghuEvent {
  final String dungeonId;

  const EnterDungeon(this.dungeonId);

  @override
  List<Object?> get props => [dungeonId];
}

/// 修炼武学
class TrainMartialArt extends JianghuEvent {
  final String skillId;

  const TrainMartialArt(this.skillId);

  @override
  List<Object?> get props => [skillId];
}

/// 使用秘籍
class UseManual extends JianghuEvent {
  final String manualId;

  const UseManual(this.manualId);

  @override
  List<Object?> get props => [manualId];
}
