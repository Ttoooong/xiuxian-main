import 'package:equatable/equatable.dart';

/// 图鉴模块事件基类
abstract class CodexEvent extends Equatable {
  const CodexEvent();

  @override
  List<Object?> get props => [];
}

/// 加载图鉴
class LoadCodex extends CodexEvent {
  /// 是否同时加载秘籍（武学页不需要秘籍）
  final bool includeManuals;

  const LoadCodex({this.includeManuals = true});

  @override
  List<Object?> get props => [includeManuals];
}

/// 按门派筛选武学
class FilterBySect extends CodexEvent {
  /// null 表示不过滤（看全部，含江湖散功）
  final String? sectId;

  const FilterBySect(this.sectId);

  @override
  List<Object?> get props => [sectId];
}

/// 按状态筛选武学
class FilterByStatus extends CodexEvent {
  /// null / 'all' 全部；'learned' 已习得；'unlearned' 未习得；'trainable' 可修炼
  final String? status;

  const FilterByStatus(this.status);

  @override
  List<Object?> get props => [status];
}

/// 搜索武学
class SearchCodex extends CodexEvent {
  final String keyword;

  const SearchCodex(this.keyword);

  @override
  List<Object?> get props => [keyword];
}
