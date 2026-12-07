import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../l10n/translations.dart';
import '../../data/services/codex_api_service.dart';
import '../bloc/codex_bloc.dart';
import '../bloc/codex_event.dart';
import '../bloc/codex_state.dart';

/// 图鉴页（Phase 2）
///
/// 展示全部武学 / 秘籍内容与玩家拥有状态，以及战力构成。
class CodexPage extends StatelessWidget {
  const CodexPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => GetIt.I<CodexBloc>()..add(const LoadMartialCodex()),
      child: BlocListener<CodexBloc, CodexState>(
        listener: (context, state) {
          if (state is CodexError) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(state.message)),
            );
          }
        },
        child: DefaultTabController(
          length: 3,
          child: Scaffold(
            appBar: AppBar(
              title: Text(t('codex.title')),
              bottom: TabBar(
                tabs: [
                  Tab(text: t('codex.tab_martial_arts')),
                  Tab(text: t('codex.tab_manuals')),
                  Tab(text: t('codex.tab_power')),
                ],
              ),
            ),
            body: const _CodexBody(),
          ),
        ),
      ),
    );
  }
}

class _CodexBody extends StatelessWidget {
  const _CodexBody();

  @override
  Widget build(BuildContext context) {
    return TabBarView(
      children: [
        _buildMartialArtsTab(context),
        _buildManualsTab(context),
        const _PowerTab(),
      ],
    );
  }

  Widget _buildMartialArtsTab(BuildContext context) {
    return BlocBuilder<CodexBloc, CodexState>(
      builder: (context, state) {
        if (state is CodexLoading) {
          return const Center(child: CircularProgressIndicator());
        }
        if (state is! MartialCodexLoaded) {
          return Center(
            child: ElevatedButton(
              onPressed: () =>
                  context.read<CodexBloc>().add(const LoadMartialCodex()),
              child: Text(t('common.retry')),
            ),
          );
        }

        final arts = state.martialArts;

        return RefreshIndicator(
          onRefresh: () async {
            context.read<CodexBloc>().add(const LoadMartialCodex());
          },
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: arts.length,
            itemBuilder: (context, index) {
              return _buildMartialArtCard(context, arts[index]);
            },
          ),
        );
      },
    );
  }

  Widget _buildMartialArtCard(BuildContext context, CodexMartialArt art) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    art.name,
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                _buildRarityTag(art.rarity),
              ],
            ),
            const SizedBox(height: 2),
            Text(
              '${art.sectName} · ${t('codex.realm_req')} Lv.${art.realmRequired}',
              style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
            ),
            const SizedBox(height: 8),
            Text(
              art.description,
              style: const TextStyle(fontSize: 12, height: 1.4),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Icon(
                  art.learned ? Icons.check_circle : Icons.lock_outline,
                  size: 15,
                  color: art.learned ? Colors.green : Colors.grey,
                ),
                const SizedBox(width: 4),
                Text(
                  art.learned
                      ? '${t('codex.learned')} Lv.${art.level}/${art.maxLevel}'
                      : t('codex.not_learned'),
                  style: TextStyle(
                    fontSize: 11,
                    color: art.learned ? Colors.green : Colors.grey.shade600,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRarityTag(String rarity) {
    final color = _rarityColor(rarity);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        _rarityLabel(rarity),
        style: TextStyle(fontSize: 10, color: color),
      ),
    );
  }

  Color _rarityColor(String rarity) {
    switch (rarity) {
      case 'legend':
        return Colors.purple;
      case 'epic':
        return Colors.deepOrange;
      case 'rare':
        return Colors.blue;
      case 'fine':
        return Colors.teal;
      default:
        return Colors.grey;
    }
  }

  String _rarityLabel(String rarity) {
    switch (rarity) {
      case 'legend':
        return t('codex.rarity_legend');
      case 'epic':
        return t('codex.rarity_epic');
      case 'rare':
        return t('codex.rarity_rare');
      case 'fine':
        return t('codex.rarity_fine');
      default:
        return t('codex.rarity_common');
    }
  }

  Widget _buildManualsTab(BuildContext context) {
    return BlocBuilder<CodexBloc, CodexState>(
      builder: (context, state) {
        if (state is CodexLoading) {
          return const Center(child: CircularProgressIndicator());
        }
        if (state is! ManualCodexLoaded) {
          return Center(
            child: ElevatedButton(
              onPressed: () =>
                  context.read<CodexBloc>().add(const LoadManualCodex()),
              child: Text(t('common.retry')),
            ),
          );
        }

        final manuals = state.manuals;

        return RefreshIndicator(
          onRefresh: () async {
            context.read<CodexBloc>().add(const LoadManualCodex());
          },
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: manuals.length,
            itemBuilder: (context, index) {
              return _buildManualCard(context, manuals[index]);
            },
          ),
        );
      },
    );
  }

  Widget _buildManualCard(BuildContext context, CodexManual manual) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    manual.name,
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                _buildRarityTag(manual.rarity),
              ],
            ),
            const SizedBox(height: 2),
            Text(
              '${manual.skillName} · ${t('codex.realm_req')} Lv.${manual.realmRequired}',
              style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
            ),
            const SizedBox(height: 8),
            Text(
              manual.description,
              style: const TextStyle(fontSize: 12, height: 1.4),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Icon(
                  manual.owned ? Icons.bookmark : Icons.bookmark_border,
                  size: 15,
                  color: manual.owned ? Colors.green : Colors.grey,
                ),
                const SizedBox(width: 4),
                Text(
                  manual.owned
                      ? (manual.skillLearned
                          ? t('codex.skill_learned')
                          : t('codex.owned'))
                      : t('codex.not_owned'),
                  style: TextStyle(
                    fontSize: 11,
                    color: manual.owned ? Colors.green : Colors.grey.shade600,
                  ),
                ),
                const Spacer(),
                if (manual.dropFromName != null)
                  Flexible(
                    child: Text(
                      manual.dropFromName!,
                      style:
                          TextStyle(fontSize: 11, color: Colors.grey.shade600),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _PowerTab extends StatelessWidget {
  const _PowerTab();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<CodexBloc, CodexState>(
      builder: (context, state) {
        if (state is! PowerBreakdownLoaded) {
          if (state is CodexLoading) {
            return const Center(child: CircularProgressIndicator());
          }
          return Center(
            child: ElevatedButton(
              onPressed: () =>
                  context.read<CodexBloc>().add(const LoadPowerBreakdown()),
              child: Text(t('common.retry')),
            ),
          );
        }

        final power = state.power;

        return RefreshIndicator(
          onRefresh: () async {
            context.read<CodexBloc>().add(const LoadPowerBreakdown());
          },
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      children: [
                        const Icon(Icons.bolt, size: 40, color: AppTheme.trueQiColor),
                        const SizedBox(height: 8),
                        Text(
                          '${power.power}',
                          style: const TextStyle(
                            fontSize: 36,
                            fontWeight: FontWeight.bold,
                            color: AppTheme.trueQiColor,
                          ),
                        ),
                        Text(
                          t('codex.total_power'),
                          style:
                              TextStyle(fontSize: 13, color: Colors.grey.shade600),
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
                      children: [
                        _buildStatRow(
                            t('codex.attack'), '${power.attack}', Icons.flash_on),
                        _buildStatRow(t('codex.defense'), '${power.defense}',
                            Icons.shield),
                        _buildStatRow(t('codex.hp'), '${power.hp}', Icons.favorite),
                        _buildStatRow(t('codex.qi_rate'), '${power.qiRate}',
                            Icons.air),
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
                          t('codex.contributions'),
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 12),
                        _buildContributionRow(
                          t('codex.from_realm'),
                          power.realmContribution,
                          power.power,
                        ),
                        _buildContributionRow(
                          t('codex.from_skills'),
                          power.skillContribution,
                          power.power,
                        ),
                        _buildContributionRow(
                          t('codex.from_faction'),
                          power.factionContribution,
                          power.power,
                        ),
                        if (power.factionId != null) ...[
                          const SizedBox(height: 8),
                          Text(
                            '${t('codex.faction_bonus')}: '
                            '×${power.factionBonus.toStringAsFixed(2)}',
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppTheme.sectColor,
                            ),
                          ),
                        ],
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

  Widget _buildStatRow(String label, String value, IconData icon) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          Icon(icon, size: 18, color: Colors.grey.shade600),
          const SizedBox(width: 10),
          Expanded(child: Text(label)),
          Text(
            value,
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildContributionRow(String label, int value, int total) {
    final percent = total <= 0 ? 0.0 : (value / total).clamp(0.0, 1.0);
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(label, style: const TextStyle(fontSize: 13)),
              Text(
                '$value',
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 5),
          ClipRRect(
            borderRadius: BorderRadius.circular(3),
            child: LinearProgressIndicator(
              value: percent,
              minHeight: 6,
              backgroundColor: Colors.grey.shade200,
              valueColor:
                  const AlwaysStoppedAnimation(AppTheme.primaryColor),
            ),
          ),
        ],
      ),
    );
  }
}
