import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/visual/visual.dart';
import '../../../../l10n/translations.dart';
import '../bloc/codex_bloc.dart';
import '../bloc/codex_event.dart';
import '../bloc/codex_state.dart';
import '../../data/services/codex_api_service.dart';

/// 图鉴页（武学 + 秘籍 全量图鉴）
///
/// 与江湖主页的「我已修习的」不同，这里展示全量内容 + 玩家状态，
/// 供玩家规划「下一门该学什么」。
class CodexPage extends StatefulWidget {
  /// 初始页签：0 = 武学，1 = 秘籍
  final int initialTab;

  const CodexPage({super.key, this.initialTab = 0});

  @override
  State<CodexPage> createState() => _CodexPageState();
}

class _CodexPageState extends State<CodexPage>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  late TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this, initialIndex: widget.initialTab);
    _searchController = TextEditingController();
  }

  @override
  void dispose() {
    _tabController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => GetIt.I<CodexBloc>()..add(const LoadCodex()),
      child: Builder(
        builder: (context) {
          return Scaffold(
            appBar: AppBar(
              title: Text(t('codex.title')),
              bottom: TabBar(
                controller: _tabController,
                tabs: const [
                  Tab(text: t('codex.tab.martial_arts')),
                  Tab(text: t('codex.tab.manuals')),
                ],
              ),
            ),
            body: BlocBuilder<CodexBloc, CodexState>(
              builder: (context, state) {
                if (state is CodexLoading || state is CodexInitial) {
                  return const Center(child: CircularProgressIndicator());
                }
                if (state is CodexError) {
                  return Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(state.message),
                        const SizedBox(height: 12),
                        FilledButton(
                          onPressed: () => context
                              .read<CodexBloc>()
                              .add(const LoadCodex()),
                          child: const Text('重试'),
                        ),
                      ],
                    ),
                  );
                }
                if (state is CodexLoaded) {
                  return Column(
                    children: [
                      _buildSearchBar(state),
                      _buildFilterBar(state),
                      Expanded(
                        child: TabBarView(
                          controller: _tabController,
                          children: [
                            _buildMartialArtsList(state),
                            _buildManualsList(state),
                          ],
                        ),
                      ),
                    ],
                  );
                }
                return const SizedBox.shrink();
              },
            ),
          );
        },
      ),
    );
  }

  /// 搜索框
  Widget _buildSearchBar(CodexState state) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 8, 12, 4),
      child: TextField(
        controller: _searchController,
        decoration: InputDecoration(
          hintText: t('codex.search_hint'),
          prefixIcon: const Icon(Icons.search),
          isDense: true,
          border: const OutlineInputBorder(),
          suffixIcon: state.keyword.isEmpty
              ? null
              : IconButton(
                  icon: const Icon(Icons.clear),
                  onPressed: () {
                    _searchController.clear();
                    context.read<CodexBloc>().add(const SearchCodex(''));
                  },
                ),
        ),
        onChanged: (value) =>
            context.read<CodexBloc>().add(SearchCodex(value)),
      ),
    );
  }

  /// 筛选条
  Widget _buildFilterBar(CodexState state) {
    if (state is! CodexLoaded) return const SizedBox.shrink();

    return SizedBox(
      height: 48,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        children: [
          _chip(
            label: t('codex.filter.all'),
            selected: state.statusFilter == 'all',
            onTap: () => context
                .read<CodexBloc>()
                .add(const FilterByStatus('all')),
          ),
          _chip(
            label: t('codex.filter.learned'),
            selected: state.statusFilter == 'learned',
            onTap: () => context
                .read<CodexBloc>()
                .add(const FilterByStatus('learned')),
          ),
          _chip(
            label: t('codex.filter.trainable'),
            selected: state.statusFilter == 'trainable',
            onTap: () => context
                .read<CodexBloc>()
                .add(const FilterByStatus('trainable')),
          ),
          _chip(
            label: t('codex.filter.unlearned'),
            selected: state.statusFilter == 'unlearned',
            onTap: () => context
                .read<CodexBloc>()
                .add(const FilterByStatus('unlearned')),
          ),
          const SizedBox(width: 8),
          const VerticalDivider(width: 1),
          const SizedBox(width: 8),
          _chip(
            label: t('codex.filter.all_sects'),
            selected: state.sectFilter == null,
            onTap: () =>
                context.read<CodexBloc>().add(const FilterBySect(null)),
          ),
          for (final sect in state.sectOptions)
            _chip(
              label: '${sect.value} (${state.martialArts.where((a) => a.requiredSect == sect.key).length})',
              selected: state.sectFilter == sect.key,
              onTap: () =>
                  context.read<CodexBloc>().add(FilterBySect(sect.key)),
            ),
          _chip(
            label: t('codex.filter.wanderers'),
            selected: state.sectFilter == 'none',
            onTap: () =>
                context.read<CodexBloc>().add(const FilterBySect('none')),
          ),
        ],
      ),
    );
  }

  Widget _chip({
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: FilterChip(
        label: Text(label),
        selected: selected,
        onSelected: (_) => onTap(),
        showCheckmark: false,
      ),
    );
  }

  /// 武学列表
  Widget _buildMartialArtsList(CodexState state) {
    if (state is! CodexLoaded) return const SizedBox.shrink();
    final arts = state.filteredMartialArts;

    if (arts.isEmpty) {
      return Center(child: Text(t('codex.empty.martial_arts')));
    }

    return ListView.builder(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      itemCount: arts.length,
      itemBuilder: (context, index) => _MartialArtCard(art: arts[index]),
    );
  }

  /// 秘籍列表
  Widget _buildManualsList(CodexState state) {
    if (state is! CodexLoaded) return const SizedBox.shrink();
    final manuals = state.filteredManuals;

    if (manuals.isEmpty) {
      return Center(child: Text(t('codex.empty.manuals')));
    }

    return ListView.builder(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      itemCount: manuals.length,
      itemBuilder: (context, index) => _ManualCard(manual: manuals[index]),
    );
  }
}

/// 武学卡片
class _MartialArtCard extends StatelessWidget {
  final CodexMartialArt art;

  const _MartialArtCard({required this.art});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SkillIconWidget(
              category: _iconCategory(art.type, art.effectType),
              level: art.learned ? art.level : 1,
              size: 40,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          art.name,
                          style: theme.textTheme.titleSmall,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      _RarityBadge(rarity: art.rarity, label: art.rarityLabel),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    art.description,
                    style: theme.textTheme.bodySmall,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 10,
                    runSpacing: 4,
                    children: [
                      _Tag(text: art.typeLabel),
                      _Tag(text: '${art.effectLabel} ${_fmt(art.currentEffect)}'),
                      if (art.sectName != null) _Tag(text: art.sectName!),
                      _Tag(text: tf('codex.realm_required', {'value': art.requiredRealm})),
                      if (art.learned)
                        _Tag(
                          text: tf('codex.level_info', {'level': art.level, 'max': art.maxLevel}),
                        ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  _StatusLine(art: art),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  static String _fmt(double v) {
    if (v == v.roundToDouble()) return v.toInt().toString();
    return v.toStringAsFixed(1);
  }
}

/// 秘籍卡片
class _ManualCard extends StatelessWidget {
  final CodexManual manual;

  const _ManualCard({required this.manual});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SkillIconWidget(category: 'support', level: 1, size: 40),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          manual.name,
                          style: theme.textTheme.titleSmall,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      _RarityBadge(
                          rarity: manual.rarity, label: manual.rarityLabel),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    manual.description,
                    style: theme.textTheme.bodySmall,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 10,
                    runSpacing: 4,
                    children: [
                      _Tag(text: manual.skillName),
                      _Tag(
                        text: tf('codex.realm_required', {'value': manual.requiredRealm}),
                      ),
                      if (manual.dropFromName != null)
                        _Tag(text: tf('codex.drop_from', {'name': manual.dropFromName!})),
                      _Tag(
                        text: '${manual.price} ${manual.currencyLabel}',
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  _ManualStatus(manual: manual),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// 武学状态行
class _StatusLine extends StatelessWidget {
  final CodexMartialArt art;

  const _StatusLine({required this.art});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    if (art.learned) {
      if (art.maxed) {
        return Text(
          t('codex.status.maxed'),
          style: theme.textTheme.bodySmall?.copyWith(color: AppTheme.successColor),
        );
      }
      return Text(
        tf('codex.status.next_cost', {'cost': art.levelCost}),
        style: theme.textTheme.bodySmall,
      );
    }

    if (!art.realmOk) {
      return Text(
        tf('codex.status.realm_locked', {'value': art.requiredRealm}),
        style: theme.textTheme.bodySmall?.copyWith(color: _warnColor),
      );
    }

    if (!art.manualOwned) {
      return Text(
        t('codex.status.need_manual'),
        style: theme.textTheme.bodySmall?.copyWith(color: _warnColor),
      );
    }

    return Text(
      t('codex.status.can_study'),
      style: theme.textTheme.bodySmall?.copyWith(color: AppTheme.successColor),
    );
  }
}

/// 秘籍状态行
class _ManualStatus extends StatelessWidget {
  final CodexManual manual;

  const _ManualStatus({required this.manual});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    if (manual.owned) {
      if (manual.skillLearned) {
        return Text(
          t('codex.status.learned'),
          style: theme.textTheme.bodySmall?.copyWith(color: AppTheme.successColor),
        );
      }
      return Text(
        t('codex.status.can_use'),
        style: theme.textTheme.bodySmall?.copyWith(color: AppTheme.successColor),
      );
    }

    if (!manual.realmOk) {
      return Text(
        tf('codex.status.realm_locked', {'value': manual.requiredRealm}),
        style: theme.textTheme.bodySmall?.copyWith(color: _warnColor),
      );
    }

    if (manual.dropFromName != null) {
      return Text(
        tf('codex.status.drop_hint', {'name': manual.dropFromName!}),
        style: theme.textTheme.bodySmall,
      );
    }

    return Text(
      t('codex.status.for_sale'),
      style: theme.textTheme.bodySmall,
    );
  }
}

/// 稀有度徽标
class _RarityBadge extends StatelessWidget {
  final String rarity;
  final String label;

  const _RarityBadge({required this.rarity, required this.label});

  @override
  Widget build(BuildContext context) {
    final color = _rarityColor(rarity);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(4),
        border: Border.all(color: color.withValues(alpha: 0.5)),
      ),
      child: Text(
        label,
        style: TextStyle(fontSize: 11, color: color),
      ),
    );
  }

  static Color _rarityColor(String rarity) {
    switch (rarity) {
      case 'legend':
        return const Color(0xFFFFB300);
      case 'epic':
        return const Color(0xFF9C27B0);
      case 'rare':
        return const Color(0xFF2196F3);
      case 'fine':
        return const Color(0xFF4CAF50);
      default:
        return const Color(0xFF9E9E9E);
    }
  }
}

/// 小标签
class _Tag extends StatelessWidget {
  final String text;

  const _Tag({required this.text});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(text, style: theme.textTheme.labelSmall),
    );
  }
}

/// 危险/攻击类语义色（AppTheme 未公开 errorColor）
const Color _warnColor = Color(0xFFFFA000);

/// 把武学类型映射到 SkillIconWidget 支持的图标分类
/// （SkillIconWidget 只认 attack / defense / support / speed）
String _iconCategory(String skillType, String effectType) {
  switch (skillType) {
    case 'light_skill':
      return 'speed';
    case 'internal':
      return 'support';
    case 'external':
    case 'weapon':
      return 'attack';
    case 'secret':
      return effectType == 'defense' || effectType == 'hp' ? 'defense' : 'attack';
    default:
      return 'attack';
  }
}
