import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/visual/visual.dart';
import '../../../../l10n/translations.dart';
import '../bloc/jianghu_bloc.dart';
import '../bloc/jianghu_event.dart';
import '../bloc/jianghu_state.dart';
import '../../data/services/jianghu_api_service.dart';

/// 危险/攻击类语义色（AppTheme 未公开 errorColor）
const Color _dangerColor = Color(0xFFE53935);

/// 江湖主页（放置武侠核心循环）
///
/// 四个页签：修炼 / 副本 / 武学 / 秘籍
class JianghuPage extends StatefulWidget {
  const JianghuPage({super.key});

  @override
  State<JianghuPage> createState() => _JianghuPageState();
}

class _JianghuPageState extends State<JianghuPage>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 4, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => GetIt.I<JianghuBloc>()..add(const LoadJianghu()),
      child: Builder(
        builder: (context) {
          return BlocListener<JianghuBloc, JianghuState>(
            listener: (context, state) {
              if (state is JianghuActionSuccess) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text(state.message)),
                );
              } else if (state is JianghuSettled) {
                final gained = state.result.gainedExp;
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(
                      gained > 0
                          ? '离线 ${state.result.settledMinutes} 分钟，获得 $gained 修为'
                          : '暂无可结算的修为',
                    ),
                  ),
                );
              } else if (state is JianghuError) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text(state.message)),
                );
              }
            },
            child: Scaffold(
              appBar: AppBar(
                title: Text(t('jianghu.title')),
                actions: [
                  IconButton(
                    icon: const Icon(Icons.menu_book),
                    tooltip: t('codex.title'),
                    onPressed: () => context.push('/codex'),
                  ),
                ],
                bottom: TabBar(
                  controller: _tabController,
                  tabs: const [
                    Tab(text: t('jianghu.tab.cultivate')),
                    Tab(text: t('jianghu.tab.dungeon')),
                    Tab(text: t('jianghu.tab.martial_arts')),
                    Tab(text: t('jianghu.tab.manuals')),
                  ],
                ),
              ),
              body: BlocBuilder<JianghuBloc, JianghuState>(
                builder: (context, state) {
                  if (state is JianghuLoading || state is JianghuInitial) {
                    return const Center(child: CircularProgressIndicator());
                  }
                  if (state is JianghuError) {
                    return Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(state.message),
                          const SizedBox(height: 12),
                          FilledButton(
                            onPressed: () => context
                                .read<JianghuBloc>()
                                .add(const LoadJianghu()),
                            child: const Text('重试'),
                          ),
                        ],
                      ),
                    );
                  }
                  if (state is JianghuLoaded) {
                    return TabBarView(
                      controller: _tabController,
                      children: [
                        _buildCultivateTab(state),
                        _buildDungeonTab(state),
                        _buildMartialArtsTab(state),
                        _buildManualsTab(state),
                      ],
                    );
                  }
                  // 操作成功/结算后的状态里带着 previousData
                  if (state is JianghuActionSuccess ||
                      state is JianghuSettled) {
                    final loaded = state is JianghuActionSuccess
                        ? state.previousData
                        : (state as JianghuSettled).previousData;
                    return TabBarView(
                      controller: _tabController,
                      children: [
                        _buildCultivateTab(loaded),
                        _buildDungeonTab(loaded),
                        _buildMartialArtsTab(loaded),
                        _buildManualsTab(loaded),
                      ],
                    );
                  }
                  return const SizedBox.shrink();
                },
              ),
            ),
          );
        },
      ),
    );
  }

  // ---------- 页签 1：修炼（挂机主界面） ----------

  Widget _buildCultivateTab(JianghuLoaded data) {
    final status = data.status;
    return RefreshIndicator(
      onRefresh: () async {
        context.read<JianghuBloc>().add(const LoadJianghu());
      },
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _buildStatusCard(status),
          const SizedBox(height: 12),
          _buildStatRow(status),
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: () =>
                context.read<JianghuBloc>().add(const SettleJianghu()),
            icon: const Icon(Icons.refresh),
            label: Text(t('jianghu.action.settle')),
          ),
        ],
      ),
    );
  }

  Widget _buildStatusCard(JianghuStatus status) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            AppTheme.realmColor.withValues(alpha: 0.25),
            AppTheme.primaryColor.withValues(alpha: 0.12),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppTheme.realmColor.withValues(alpha: 0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              RealmEmblemWidget(tier: status.realmLevel, size: 44),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      status.realmName,
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Text(
                      '修为 ${status.cultivationExp.toStringAsFixed(1)}',
                      style: TextStyle(
                        fontSize: 13,
                        color: Colors.grey.shade600,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (status.pendingDungeonEndsAt != null) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                const Icon(Icons.swords, size: 16),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    '副本挑战进行中，${
                      status.pendingDungeonEndsAt!
                          .difference(DateTime.now())
                          .inMinutes
                            .clamp(0, 9999)
                    } 分钟后结算',
                    style: const TextStyle(fontSize: 12),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildStatRow(JianghuStatus status) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        StatChip(
          value: '${status.power}',
          label: t('jianghu.stat.power'),
          color: AppTheme.realmColor,
          icon: Icons.bolt,
        ),
        StatChip(
          value: '${status.attack}',
          label: t('jianghu.stat.attack'),
          color: _dangerColor,
          icon: Icons.trending_up,
        ),
        StatChip(
          value: '${status.defense}',
          label: t('jianghu.stat.defense'),
          color: AppTheme.sectColor,
          icon: Icons.shield_outlined,
        ),
        StatChip(
          value: '${status.hp}',
          label: t('jianghu.stat.hp'),
          color: AppTheme.successColor,
          icon: Icons.favorite_border,
        ),
        StatChip(
          value: '${status.qiRate}',
          label: t('jianghu.stat.qi_rate'),
          color: AppTheme.trueQiColor,
          icon: Icons.auto_graph,
        ),
      ],
    );
  }

  // ---------- 页签 2：副本 ----------

  Widget _buildDungeonTab(JianghuLoaded data) {
    if (data.maps.isEmpty) {
      return const Center(child: Text('暂无副本'));
    }
    final realmLevel = data.status.realmLevel;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        for (final map in data.maps) ...[
          _buildMapHeader(map, realmLevel),
          const SizedBox(height: 8),
          for (final dungeon in map.dungeons) ...[
            _buildDungeonCard(dungeon, realmLevel, data.status.power),
            const SizedBox(height: 8),
          ],
          const SizedBox(height: 12),
        ],
      ],
    );
  }

  Widget _buildMapHeader(JianghuMap map, int realmLevel) {
    final locked = map.requiredRealm > realmLevel;
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Row(
        children: [
          Icon(
            locked ? Icons.lock_outline : Icons.map_outlined,
            size: 18,
            color: locked ? Colors.grey : AppTheme.primaryColor,
          ),
          const SizedBox(width: 6),
          Text(
            map.name,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
          const SizedBox(width: 8),
          if (locked)
            Text(
              '需 ${map.requiredRealm} 阶',
              style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
            ),
        ],
      ),
    );
  }

  Widget _buildDungeonCard(
    JianghuDungeon dungeon,
    int realmLevel,
    int power,
  ) {
    final locked = dungeon.requiredRealm > realmLevel;
    final risky = dungeon.recommendedPower > power;

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: Colors.grey.withValues(alpha: 0.2)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    dungeon.name,
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: _dangerColor.withValues(alpha: 0.12),                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    '难度 ${dungeon.difficulty}',
                    style: const TextStyle(
                      fontSize: 11,
                      color: _dangerColor,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              dungeon.description,
              style: TextStyle(
                fontSize: 12,
                color: Colors.grey.shade600,
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 14,
              runSpacing: 6,
              children: [
                _metaText('修为', '${dungeon.baseExpReward}'),
                _metaText('银两', '${dungeon.baseSilver}'),
                _metaText('时长', '${dungeon.durationSeconds ~/ 60} 分'),
                _metaText('推荐战力', '${dungeon.recommendedPower}'),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                if (risky && !locked)
                  Expanded(
                    child: Text(
                      '战力偏低，可能失败',
                      style: TextStyle(
                        fontSize: 11,
                        color: Colors.grey.shade600,
                      ),
                    ),
                  )
                else
                  const Spacer(),
                FilledButton(
                  onPressed: locked
                      ? null
                      : () => context
                          .read<JianghuBloc>()
                          .add(EnterDungeon(dungeon.id)),
                  child: Text(locked ? '需 ${dungeon.requiredRealm} 阶' : t('jianghu.action.challenge')),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _metaText(String label, String value) {
    return Text(
      '$label $value',
      style: TextStyle(fontSize: 12, color: Colors.grey.shade700),
    );
  }

  // ---------- 页签 3：武学 ----------

  Widget _buildMartialArtsTab(JianghuLoaded data) {
    if (data.martialArts.isEmpty) {
      return const EmptyState(
        title: t('jianghu.empty.martial_arts'),
        description: '通过副本掉落秘籍，或到集市购买',
      );
    }
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        for (final art in data.martialArts) ...[
          _buildMartialArtCard(art, data.status.cultivationExp),
          const SizedBox(height: 8),
        ],
      ],
    );
  }

  Widget _buildMartialArtCard(MartialArt art, double exp) {
    final maxed = art.level >= art.maxLevel;
    final cost = art.nextLevelCost;

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: Colors.grey.withValues(alpha: 0.2)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            SkillIconWidget(
              category: _iconCategory(art.effectType),
              level: art.level,
              size: 44,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          art.name,
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        '${art.level}/${art.maxLevel}',
                        style: TextStyle(
                          fontSize: 12,
                          color: Colors.grey.shade600,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${art.rarityLabel} · ${art.effectLabel} +${art.effectValue.toStringAsFixed(0)}',
                    style: TextStyle(
                      fontSize: 12,
                      color: Colors.grey.shade600,
                    ),
                  ),
                  if (!maxed)
                    Text(
                      '升级需 $cost 修为',
                      style: TextStyle(
                        fontSize: 11,
                        color: exp >= cost
                            ? AppTheme.successColor
                            : Colors.grey.shade500,
                      ),
                    ),
                ],
              ),
            ),
            FilledButton(
              onPressed: maxed || exp < cost
                  ? null
                  : () => context
                      .read<JianghuBloc>()
                      .add(TrainMartialArt(art.skillId)),
              child: Text(maxed ? t('jianghu.action.maxed') : t('jianghu.action.train')),
            ),
          ],
        ),
      ),
    );
  }

  /// 效果类型 → 图标分类（attack / defense / support / speed）
  String _iconCategory(String effectType) {
    switch (effectType) {
      case 'attack':
        return 'attack';
      case 'defense':
      case 'hp':
        return 'defense';
      case 'qi_rate':
      case 'exp_rate':
        return 'support';
      case 'dodge':
        return 'speed';
      default:
        return 'attack';
    }
  }

  // ---------- 页签 4：秘籍 ----------

  Widget _buildManualsTab(JianghuLoaded data) {
    if (data.manuals.isEmpty) {
      return const EmptyState(
        title: t('jianghu.empty.manuals'),
        description: '挑战副本有概率掉落秘籍',
      );
    }
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        for (final manual in data.manuals) ...[
          Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(14),
              side: BorderSide(color: Colors.grey.withValues(alpha: 0.2)),
            ),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  SkillIconWidget(category: 'support', level: 1, size: 40),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          manual.name,
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          manual.description,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 12,
                            color: Colors.grey.shade600,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  FilledButton(
                    onPressed: () => context
                        .read<JianghuBloc>()
                        .add(UseManual(manual.manualId)),
                    child: Text(t('jianghu.action.study')),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 8),
        ],
      ],
    );
  }
}
