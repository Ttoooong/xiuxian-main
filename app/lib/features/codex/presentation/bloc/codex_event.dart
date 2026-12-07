import 'package:equatable/equatable.dart';

/// 图鉴事件
abstract class CodexEvent extends Equatable {
  const CodexEvent();

  @override
  List<Object?> get props => [];
}

/// 加载武学图鉴
class LoadMartialCodex extends CodexEvent {
  const LoadMartialCodex();
}

/// 加载秘籍图鉴
class LoadManualCodex extends CodexEvent {
  const LoadManualCodex();
}

/// 加载战力构成
class LoadPowerBreakdown extends CodexEvent {
  const LoadPowerBreakdown();
}
