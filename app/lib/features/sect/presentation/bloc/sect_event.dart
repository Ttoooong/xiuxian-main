import 'package:equatable/equatable.dart';

/// 宗门事件基类
abstract class SectEvent extends Equatable {
  const SectEvent();

  @override
  List<Object?> get props => [];
}

/// 加载我的宗门
class LoadMySect extends SectEvent {
  const LoadMySect();
}

/// 加载宗门列表
class LoadSectList extends SectEvent {
  final int page;
  final int pageSize;

  const LoadSectList({this.page = 1, this.pageSize = 20});

  @override
  List<Object?> get props => [page, pageSize];
}

/// 创建宗门
class CreateSect extends SectEvent {
  final String name;
  final String description;
  final String? icon;

  const CreateSect({
    required this.name,
    required this.description,
    this.icon,
  });

  @override
  List<Object?> get props => [name, description, icon];
}

/// 加入宗门
class JoinSect extends SectEvent {
  final String sectId;

  const JoinSect(this.sectId);

  @override
  List<Object?> get props => [sectId];
}

/// 离开宗门
class LeaveSect extends SectEvent {
  final String sectId;

  const LeaveSect(this.sectId);

  @override
  List<Object?> get props => [sectId];
}

/// 搜索宗门
class SearchSects extends SectEvent {
  final String keyword;

  const SearchSects(this.keyword);

  @override
  List<Object?> get props => [keyword];
}
