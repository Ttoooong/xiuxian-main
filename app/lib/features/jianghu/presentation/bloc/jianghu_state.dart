import 'package:equatable/equatable.dart';

import '../../data/services/jianghu_api_service.dart';

/// 江湖状态
abstract class JianghuState extends Equatable {
  const JianghuState();

  @override
  List<Object?> get props => [];
}

/// 初始
class JianghuInitial extends JianghuState {
  const JianghuInitial();
}

/// 加载中
class JianghuLoading extends JianghuState {
  const JianghuLoading();
}

/// 总状态加载完成
class JianghuStatusLoaded extends JianghuState {
  final JianghuStatus status;

  const JianghuStatusLoaded(this.status);

  @override
  List<Object?> get props => [status];
}

/// 地图与副本加载完成
class JianghuMapsLoaded extends JianghuState {
  final List<JianghuMap> maps;

  const JianghuMapsLoaded(this.maps);

  @override
  List<Object?> get props => [maps];
}

/// 我的武学加载完成
class MyMartialArtsLoaded extends JianghuState {
  final List<MartialArt> martialArts;

  const MyMartialArtsLoaded(this.martialArts);

  @override
  List<Object?> get props => [martialArts];
}

/// 我的秘籍加载完成
class MyManualsLoaded extends JianghuState {
  final List<OwnedManual> manuals;

  const MyManualsLoaded(this.manuals);

  @override
  List<Object?> get props => [manuals];
}

/// 副本挑战结果（含战斗日志）
class DungeonRunFinished extends JianghuState {
  final DungeonRunResult result;

  const DungeonRunFinished(this.result);

  @override
  List<Object?> get props => [result];
}

/// 修炼结果
class MartialArtTrained extends JianghuState {
  final TrainResult result;

  const MartialArtTrained(this.result);

  @override
  List<Object?> get props => [result];
}

/// 使用秘籍结果
class JianghuManualUsed extends JianghuState {
  final UseManualResult result;

  const JianghuManualUsed(this.result);

  @override
  List<Object?> get props => [result];
}

/// 错误
class JianghuError extends JianghuState {
  final String message;

  const JianghuError(this.message);

  @override
  List<Object?> get props => [message];
}
