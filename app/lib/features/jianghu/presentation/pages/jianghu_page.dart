import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../l10n/translations.dart';
import '../../data/services/jianghu_api_service.dart';
import '../bloc/jianghu_bloc.dart';
import '../bloc/jianghu_event.dart';
import '../bloc/jianghu_state.dart';
import '../widgets/battle_log_panel.dart';

/// 江湖主页（Phase 1）
///
/// 展示放置收益、地图副本、我已习得的武学与我拥有的秘籍。
class JianghuPage extends StatelessWidget {
  const JianghuPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => GetIt.I<JianghuBloc>()..add(const LoadJianghuStatus()),
      child: BlocListener<JianghuBloc, JianghuState>(
        listener: (context, state) {
          if (state is DungeonRunFinished) {
            _showDungeonResult(context, state.result);
          } else if (state is MartialArtTrained) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(state.result.message),
                backgroundColor:
                    state.result.success ? Colors.green : Colors.red,
              ),
            );
          } else if (state is JianghuManualUsed) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(state.result.message),
                backgroundColor:
                    state.result.success ? Colors.green : Colors.red,
              ),
            );
          } else if (state is JianghuError) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(state.message)),
            );
          }
        },
        child: DefaultTabController(
          length: 4,
          child: Scaffold(
            appBar: AppBar(
              title: Text(t('jianghu.title')),
              bottom: TabBar(
                isScrollable: true,
                tabAlignment: TabAlignment.start,
                tabs: [
                  Tab(text: t('jianghu.tab_overview')),
                  Tab(text: t('jianghu.tab_maps')),
                  Tab(text: t('jianghu.tab_martial_arts')),
                  Tab(text: t('jianghu.tab_manuals')),
                ],
              ),
            ),
            body: const _JianghuBody(),
          ),
        ),
      ),
    );
  }

  void _showDungeonResult(BuildContext context, DungeonRunResult result) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      builder: (sheetContext) {
        return DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.7,
          maxChildSize: 0.92,
          builder: (context, scrollController) {
            return SingleChildScrollView(
              controller: scrollController,
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(
                        result.cleared
                            ? Icons.emoji_events
                            : Icons.report_gmailerrorred,
                        color: result.cleared ? Colors.green : Colors.red,
                        size: 28,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          result.dungeonName,
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    result.message,
                    style: TextStyle(color: Colors.grey.shade700),
                  ),
                  if (result.cleared) ...[
                    const SizedBox(height: 16),
                    _buildRewards(context, result),
                  ],
                  const SizedBox(height: 20),
                  BattleLogPanel(
                    rounds: result.battleLog,
                    win: result.cleared,
                    message: result.message,
                  ),
                  const SizedBox(height: 20),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () => Navigator.of(context).pop(),
                      child: Text(t('common.confirm')),
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Widget _buildRewards(BuildContext context, DungeonRunResult result) {
    final items = <String>[];
    if (result.exp > 0) items.add('修为 +${result.exp}');
    if (result.silver > 0) items.add('银两 +${result.silver}');
    if (result.gold > 0) items.add('黄金 +${result.gold}');
    if (result.qi > 0) items.add('真气 +${result.qi}');

    if (items.isEmpty) return const SizedBox.shrink();

    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: items
          .map(
            (e) => Chip(
              label: Text(e),
              backgroundColor:
                  AppTheme.trueQiColor.withValues(alpha: 0.15),
            ),
          )
          .toList(),
    );
  }
}

class _JianghuBody extends StatelessWidget {
  const _JianghuBody();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<JianghuBloc, JianghuState>(
      builder: (context, state) {
        return TabBarView(
          children: [
            _buildOverviewTab(context),
            _buildMapsTab(context),
            _buildMartialArtsTab(context),
            _buildManualsTab(context),
          ],
        );
      },
    );
  }

  Widget _buildOverviewTab(BuildContext context) {
    return BlocBuilder<JianghuBloc, JianghuState>(
      builder: (context, state) {
        if (state is JianghuLoading) {
          return const Center(child: CircularProgressIndicator());
        }
        if (state is! JianghuStatusLoaded) {
          return Center(
            child: ElevatedButton(
              onPressed: () => context
                  .read<JianghuBloc>()
                  .add(const LoadJianghuStatus()),
              child: Text(t('common.retry')),
            ),
          );
        }

        final status = state.status;
        final settle = status.settle;

        return RefreshIndicator(
          onRefresh: () async {
            context.read<JianghuBloc>().add(const LoadJianghuStatus());
          },
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              t('jianghu.idle_income'),
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            Text(
                              '+${settle.gainedExp.toStringAsFixed(0)}',
                              style: const TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.bold,
                                color: AppTheme.trueQiColor,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          t('jianghu.offline_hours',
                              {'hours': settle.offlineHours.toStringAsFixed(2)}),
                          style: TextStyle(
                            fontSize: 12,
                            color: Colors.grey.shade700,
                          ),
                        ),
                        if (settle.capped) ...[
                          const SizedBox(height: 4),
                          Text(
                            t('jianghu.capped'),
                            style: const TextStyle(
                              fontSize: 12,
                              color: Colors.orange,
                            ),
                          ),
                        ],
                        const SizedBox(height: 16),
                        SizedBox(
                          width: double.infinity,
                          child: ElevatedButton.icon(
                            onPressed: () => context
                                .read<JianghuBloc>()
                                .add(const SettleJianghu()),
                            icon: const Icon(Icons.autorenew),
                            label: Text(t('jianghu.settle')),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppTheme.trueQiColor,
                              foregroundColor: Colors.black87,
                              padding: const EdgeInsets.symmetric(vertical: 14),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          t('jianghu.my_status'),
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 12),
                        _buildRow(
                          t('jianghu.realm'),
                          '${status.realmName} (Lv.${status.realmLevel})',
                        ),
                        _buildRow(t('jianghu.power'), '${status.power}'),
                        _buildRow(t('jianghu.attack'), '${status.attack}'),
                        _buildRow(t('jianghu.defense'), '${status.defense}'),
                        _buildRow(t('jianghu.hp'), '${status.hp}'),
                        _buildRow(t('jianghu.sect'),
                            status.sectId ?? t('jianghu.no_sect')),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: TextStyle(fontSize: 13, color: Colors.grey.shade700),
          ),
          Text(
            value,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMapsTab(BuildContext context) {
    return BlocBuilder<JianghuBloc, JianghuState>(
      builder: (context, state) {
        if (state is JianghuLoading) {
          return const Center(child: CircularProgressIndicator());
        }
        if (state is! JianghuMapsLoaded) {
          return Center(
            child: ElevatedButton(
              onPressed: () =>
                  context.read<JianghuBloc>().add(const LoadJianghuMaps()),
              child: Text(t('common.retry')),
            ),
          );
        }

        final maps = state.maps;

        return RefreshIndicator(
          onRefresh: () async {
            context.read<JianghuBloc>().add(const LoadJianghuMaps());
          },
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: maps.length,
            itemBuilder: (context, index) {
              return _buildMapCard(context, maps[index]);
            },
          ),
        );
      },
    );
  }

  Widget _buildMapCard(BuildContext context, JianghuMap map) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    map.name,
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                if (!map.unlocked)
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.grey.shade200,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      t('jianghu.locked'),
                      style: const TextStyle(fontSize: 10),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              map.description,
              style: TextStyle(fontSize: 12, color: Colors.grey.shade700),
            ),
            const SizedBox(height: 12),
            ...map.dungeons.map((d) => _buildDungeonTile(context, d, map.unlocked)),
          ],
        ),
      ),
    );
  }

  Widget _buildDungeonTile(
      BuildContext context, JianghuDungeon dungeon, bool mapUnlocked) {
    final enabled = mapUnlocked && dungeon.realmRequired >= 0;

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.grey.shade50,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: Colors.grey.shade200),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  dungeon.name,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '${t('jianghu.realm_req')} Lv.${dungeon.realmRequired} · '
                  '${t('jianghu.power_req')} ${dungeon.powerRequired} · '
                  '${t('jianghu.daily_limit')} ${dungeon.dailyLimit}',
                  style: TextStyle(fontSize: 11, color: Colors.grey.shade700),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          FilledButton(
            onPressed: enabled
                ? () => context
                    .read<JianghuBloc>()
                    .add(EnterJianghuDungeon(dungeon.id))
                : null,
            style: FilledButton.styleFrom(
              visualDensity: VisualDensity.compact,
            ),
            child: Text(t('jianghu.challenge')),
          ),
        ],
      ),
    );
  }

  Widget _buildMartialArtsTab(BuildContext context) {
    return BlocBuilder<JianghuBloc, JianghuState>(
      builder: (context, state) {
        if (state is! MyMartialArtsLoaded) {
          if (state is JianghuLoading) {
            return const Center(child: CircularProgressIndicator());
          }
          return Center(
            child: ElevatedButton(
              onPressed: () =>
                  context.read<JianghuBloc>().add(const LoadMyMartialArts()),
              child: Text(t('common.retry')),
            ),
          );
        }

        final arts = state.martialArts;

        if (arts.isEmpty) {
          return Center(child: Text(t('jianghu.no_martial_arts')));
        }

        return RefreshIndicator(
          onRefresh: () async {
            context.read<JianghuBloc>().add(const LoadMyMartialArts());
          },
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: arts.length,
            itemBuilder: (context, index) {
              return _buildMartialArtTile(context, arts[index]);
            },
          ),
        );
      },
    );
  }

  Widget _buildMartialArtTile(BuildContext context, MartialArt art) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        title: Row(
          children: [
            Expanded(
              child: Text(
                art.name,
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
            Text(
              'Lv.${art.level}/${art.maxLevel}',
              style: TextStyle(fontSize: 12, color: Colors.grey.shade700),
            ),
          ],
        ),
        subtitle: Text(art.description),
        trailing: art.maxed
            ? const Icon(Icons.check_circle, color: Colors.green)
            : FilledButton(
                onPressed: () => context
                    .read<JianghuBloc>()
                    .add(TrainMartialArt(art.skillId)),
                style: FilledButton.styleFrom(
                  visualDensity: VisualDensity.compact,
                ),
                child: Text(t('jianghu.train')),
              ),
      ),
    );
  }

  Widget _buildManualsTab(BuildContext context) {
    return BlocBuilder<JianghuBloc, JianghuState>(
      builder: (context, state) {
        if (state is! MyManualsLoaded) {
          if (state is JianghuLoading) {
            return const Center(child: CircularProgressIndicator());
          }
          return Center(
            child: ElevatedButton(
              onPressed: () =>
                  context.read<JianghuBloc>().add(const LoadMyManuals()),
              child: Text(t('common.retry')),
            ),
          );
        }

        final manuals = state.manuals;

        if (manuals.isEmpty) {
          return Center(child: Text(t('jianghu.no_manuals')));
        }

        return RefreshIndicator(
          onRefresh: () async {
            context.read<JianghuBloc>().add(const LoadMyManuals());
          },
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: manuals.length,
            itemBuilder: (context, index) {
              return _buildManualTile(context, manuals[index]);
            },
          ),
        );
      },
    );
  }

  Widget _buildManualTile(BuildContext context, OwnedManual manual) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        title: Text(
          manual.name,
          style: const TextStyle(fontWeight: FontWeight.w600),
        ),
        subtitle: Text(
          manual.learned
              ? '${manual.skillName} · ${t('jianghu.learned')}'
              : '${manual.skillName} · ${t('jianghu.realm_req')} Lv.${manual.realmRequired}',
        ),
        trailing: manual.learned
            ? const Icon(Icons.check_circle, color: Colors.green)
            : FilledButton(
                onPressed: () => context
                    .read<JianghuBloc>()
                    .add(UseJianghuManual(manual.manualId)),
                style: FilledButton.styleFrom(
                  visualDensity: VisualDensity.compact,
                ),
                child: Text(t('jianghu.study')),
              ),
      ),
    );
  }
}
