import 'package:equatable/equatable.dart';

import '../../data/services/codex_api_service.dart';

/// 图鉴模块状态基类
abstract class CodexState extends Equatable {
  const CodexState();

  @override
  List<Object?> get props => [];
}

/// 初始状态
class CodexInitial extends CodexState {
  const CodexInitial();
}

/// 加载中
class CodexLoading extends CodexState {
  const CodexLoading();
}

/// 数据加载成功
class CodexLoaded extends CodexState {
  final List<CodexMartialArt> martialArts;
  final List<CodexManual> manuals;
  final PowerBreakdown? powerBreakdown;

  /// 当前筛选条件
  final String? sectFilter;
  final String? statusFilter;
  final String keyword;

  const CodexLoaded({
    this.martialArts = const [],
    this.manuals = const [],
    this.powerBreakdown,
    this.sectFilter,
    this.statusFilter = 'all',
    this.keyword = '',
  });

  @override
  List<Object?> get props => [
        martialArts,
        manuals,
        powerBreakdown,
        sectFilter,
        statusFilter,
        keyword,
      ];

  /// 按当前条件筛选后的武学
  List<CodexMartialArt> get filteredMartialArts {
    final kw = keyword.trim().toLowerCase();
    return martialArts.where((a) {
      if (sectFilter != null) {
        // 'none' 表示只显示江湖散功（无门派）
        if (sectFilter == 'none') {
          if (a.sectName != null) return false;
        } else if (a.requiredSect != sectFilter) {
          return false;
        }
      }
      switch (statusFilter) {
        case 'learned':
          if (!a.learned) return false;
          break;
        case 'unlearned':
          if (a.learned) return false;
          break;
        case 'trainable':
          if (!a.canTrain) return false;
          break;
      }
      if (kw.isEmpty) return true;
      return a.name.toLowerCase().contains(kw) ||
          a.description.toLowerCase().contains(kw) ||
          (a.sectName?.toLowerCase().contains(kw) ?? false);
    }).toList();
  }

  /// 按当前条件筛选后的秘籍
  List<CodexManual> get filteredManuals {
    final kw = keyword.trim().toLowerCase();
    return manuals.where((m) {
      if (statusFilter == 'owned') {
        if (!m.owned) return false;
      } else if (statusFilter == 'usable') {
        if (!m.usable) return false;
      }
      if (kw.isEmpty) return true;
      return m.name.toLowerCase().contains(kw) ||
          m.description.toLowerCase().contains(kw) ||
          m.skillName.toLowerCase().contains(kw);
    }).toList();
  }

  /// 图鉴中出现过的门派（按武学数量排序）
  List<MapEntry<String, String>> get sectOptions {
    final counts = <String, int>{};
    final names = <String, String>{};
    for (final a in martialArts) {
      if (a.requiredSect == null) continue;
      counts[a.requiredSect!] = (counts[a.requiredSect!] ?? 0) + 1;
      names[a.requiredSect!] = a.sectName ?? a.requiredSect!;
    }
    final entries = counts.entries.toList()
      ..sort((x, y) => y.value.compareTo(x.value));
    return entries
        .map((e) => MapEntry<String, String>(e.key, names[e.key] ?? e.key))
        .toList();
  }

  /// 复制并更新部分字段
  CodexLoaded copyWith({
    List<CodexMartialArt>? martialArts,
    List<CodexManual>? manuals,
    PowerBreakdown? powerBreakdown,
    String? sectFilter,
    bool clearSectFilter = false,
    String? statusFilter,
    String? keyword,
  }) {
    return CodexLoaded(
      martialArts: martialArts ?? this.martialArts,
      manuals: manuals ?? this.manuals,
      powerBreakdown: powerBreakdown ?? this.powerBreakdown,
      sectFilter: clearSectFilter ? null : (sectFilter ?? this.sectFilter),
      statusFilter: statusFilter ?? this.statusFilter,
      keyword: keyword ?? this.keyword,
    );
  }
}

/// 加载失败
class CodexError extends CodexState {
  final String message;

  const CodexError(this.message);

  @override
  List<Object?> get props => [message];
}
