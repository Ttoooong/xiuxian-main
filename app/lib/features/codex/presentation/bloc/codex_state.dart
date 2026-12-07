import 'package:equatable/equatable.dart';

import '../../data/services/codex_api_service.dart';

/// 图鉴状态
abstract class CodexState extends Equatable {
  const CodexState();

  @override
  List<Object?> get props => [];
}

/// 初始
class CodexInitial extends CodexState {
  const CodexInitial();
}

/// 加载中
class CodexLoading extends CodexState {
  const CodexLoading();
}

/// 武学图鉴加载完成
class MartialCodexLoaded extends CodexState {
  final List<CodexMartialArt> martialArts;

  const MartialCodexLoaded(this.martialArts);

  @override
  List<Object?> get props => [martialArts];
}

/// 秘籍图鉴加载完成
class ManualCodexLoaded extends CodexState {
  final List<CodexManual> manuals;

  const ManualCodexLoaded(this.manuals);

  @override
  List<Object?> get props => [manuals];
}

/// 战力构成加载完成
class PowerBreakdownLoaded extends CodexState {
  final PowerBreakdown power;

  const PowerBreakdownLoaded(this.power);

  @override
  List<Object?> get props => [power];
}

/// 错误
class CodexError extends CodexState {
  final String message;

  const CodexError(this.message);

  @override
  List<Object?> get props => [message];
}
