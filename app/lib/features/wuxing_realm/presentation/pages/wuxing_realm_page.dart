import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../l10n/translations.dart';
import '../../data/services/wuxing_realm_api_service.dart';
import '../bloc/wuxing_realm_bloc.dart';
import '../bloc/wuxing_realm_event.dart';
import '../bloc/wuxing_realm_state.dart';

/// 武侠境界页（Phase 3.1）
///
/// 展示当前境界、修为进度、突破成功率，并提供突破操作与 15 阶境界图。
class WuxingRealmPage extends StatelessWidget {
  const WuxingRealmPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => GetIt.I<WuxingRealmBloc>()..add(const LoadWuxingRealm()),
      child: BlocListener<WuxingRealmBloc, WuxingRealmState>(
        listener: (context, state) {
          if (state is WuxingRealmBreakthroughDone) {
            final outcome = state.outcome;
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(outcome.message),
                backgroundColor:
                    outcome.success ? Colors.green : Colors.red,
                duration: const Duration(seconds: 3),
              ),
            );
          } else if (state is WuxingRealmError) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(state.message)),
            );
          }
        },
        child: DefaultTabController(
          length: 2,
          child: Scaffold(
            appBar: AppBar(
              title: Text(t('wuxing_realm.title')),
              bottom: TabBar(
                tabs: [
                  Tab(text: t('wuxing_realm.tab_current')),
                  Tab(text: t('wuxing_realm.tab_tiers')),
                ],
              ),
            ),
            body: const _WuxingRealmBody(),
          ),
        ),
      ),
    );
  }
}

class _WuxingRealmBody extends StatelessWidget {
  const _WuxingRealmBody();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<WuxingRealmBloc, WuxingRealmState>(
      builder: (context, state) {
        if (state is WuxingRealmLoading) {
          return const Center(child: CircularProgressIndicator());
        }

        WuxingRealmLoaded? loaded;
        if (state is WuxingRealmLoaded) {
          loaded = state;
        } else if (state is WuxingRealmBreakthroughDone) {
          loaded = state.previous;
        }

        if (loaded == null) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(t('wuxing_realm.load_failed')),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => context
                      .read<WuxingRealmBloc>()
                      .add(const LoadWuxingRealm()),
                  child: Text(t('common.retry')),
                ),
              ],
            ),
          );
        }

        return TabBarView(
          children: [
            _buildCurrentTab(context, loaded),
            _buildTiersTab(context, loaded),
          ],
        );
      },
    );
  }

  Widget _buildCurrentTab(BuildContext context, WuxingRealmLoaded loaded) {
    final info = loaded.info;

    return RefreshIndicator(
      onRefresh: () async {
        context.read<WuxingRealmBloc>().add(const LoadWuxingRealm());
      },
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            _buildCurrentRealmCard(context, info),
            const SizedBox(height: 16),
            _buildExpCard(context, info),
            const SizedBox(height: 16),
            _buildBreakthroughCard(context, info),
            const SizedBox(height: 16),
            _buildStatsRow(context, info),
            const SizedBox(height: 16),
            _buildHistoryCard(context, loaded),
          ],
        ),
      ),
    );
  }

  Widget _buildCurrentRealmCard(BuildContext context, WuxingRealmInfo info) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              decoration: BoxDecoration(
                color: AppTheme.realmColor.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Text(
                info.stageName,
                style: const TextStyle(
                  color: AppTheme.realmColor,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            const SizedBox(height: 16),
            Text(
              info.realmName,
              style: const TextStyle(
                fontSize: 32,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Lv.${info.realmLevel} / ${info.maxLevel}',
              style: TextStyle(color: Colors.grey.shade600),
            ),
            if (info.current.description.isNotEmpty) ...[
              const SizedBox(height: 12),
              Text(
                info.current.description,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 13,
                  color: Colors.grey.shade700,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildExpCard(BuildContext context, WuxingRealmInfo info) {
    final need = info.next?.qiRequired ?? 0;
    final progress = info.expProgress;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  t('wuxing_realm.cultivation'),
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                Text(
                  '${info.cultivationExp.toStringAsFixed(0)} / $need',
                  style: const TextStyle(
                    fontSize: 14,
                    color: Colors.grey.shade700,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: progress,
                minHeight: 8,
                backgroundColor: Colors.grey.shade200,
                valueColor:
                    const AlwaysStoppedAnimation(AppTheme.trueQiColor),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              info.isMax
                  ? t('wuxing_realm.max_reached')
                  : tf('wuxing_realm.exp_to_next',
                      {'need': (need - info.cultivationExp).clamp(0, need).toStringAsFixed(0)}),
              style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBreakthroughCard(BuildContext context, WuxingRealmInfo info) {
    if (info.isMax) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              const Icon(Icons.emoji_events, size: 48, color: Colors.orange),
              const SizedBox(height: 12),
              Text(
                t('wuxing_realm.max_reached'),
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                t('wuxing_realm.max_reached_desc'),
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: Colors.grey.shade700),
              ),
            ],
          ),
        ),
      );
    }

    final next = info.next;
    if (next == null) {
      // 服务端未返回下一境界（理论上仅在满境界时发生），按满境界处理
      return const SizedBox.shrink();
    }
    final rate = info.nextRate ?? next.successRate;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              t('wuxing_realm.next_realm'),
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            _buildRow(t('wuxing_realm.target'), next.name),
            _buildRow(t('wuxing_realm.cost'),
                '${next.qiRequired} ${t('wuxing_realm.cultivation')}'),
            _buildRow(t('wuxing_realm.base_rate'),
                '${(next.successRate * 100).toStringAsFixed(0)}%'),
            _buildRow(t('wuxing_realm.actual_rate'),
                '${(rate * 100).toStringAsFixed(1)}%',
                highlight: true),
            _buildRow(t('wuxing_realm.insight'),
                '${info.insight}  (+${(info.insight * next.insightRateBonus * 100).toStringAsFixed(1)}%)'),
            _buildRow(t('wuxing_realm.failure_loss'),
                '${(next.failureLossRate * 100).toStringAsFixed(0)}%'),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: info.canBreakthrough
                    ? () => context
                        .read<WuxingRealmBloc>()
                        .add(const BreakthroughRealm())
                    : null,
                icon: const Icon(Icons.bolt),
                label: Text(t('wuxing_realm.breakthrough')),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.realmColor,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
              ),
            ),
            if (!info.canBreakthrough) ...[
              const SizedBox(height: 8),
              Text(
                t('wuxing_realm.not_enough_exp'),
                style: const TextStyle(fontSize: 12, color: Colors.orange),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildRow(String label, String value, {bool highlight = false}) {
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
            style: TextStyle(
              fontSize: 13,
              fontWeight: highlight ? FontWeight.bold : FontWeight.w600,
              color: highlight ? AppTheme.realmColor : null,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatsRow(BuildContext context, WuxingRealmInfo info) {
    final stats = info.stats;
    return Row(
      children: [
        Expanded(
          child: _buildStatCard(
            t('wuxing_realm.attack'),
            '${stats.attack}',
            Icons.flash_on,
            AppTheme.errorColor,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _buildStatCard(
            t('wuxing_realm.defense'),
            '${stats.defense}',
            Icons.shield,
            AppTheme.primaryColor,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _buildStatCard(
            t('wuxing_realm.hp'),
            '${stats.hp}',
            Icons.favorite,
            AppTheme.stepsColor,
          ),
        ),
      ],
    );
  }

  Widget _buildStatCard(String label, String value, IconData icon, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          children: [
            Icon(icon, color: color, size: 22),
            const SizedBox(height: 6),
            Text(
              value,
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: color,
              ),
            ),
            Text(
              label,
              style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHistoryCard(BuildContext context, WuxingRealmLoaded loaded) {
    if (loaded.history.isEmpty) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Center(
            child: Text(
              t('wuxing_realm.no_history'),
              style: TextStyle(color: Colors.grey.shade600),
            ),
          ),
        ),
      );
    }

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              t('wuxing_realm.history'),
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            ...loaded.history.map(_buildHistoryRow),
          ],
        ),
      ),
    );
  }

  Widget _buildHistoryRow(BreakthroughRecord record) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        children: [
          Icon(
            record.success ? Icons.check_circle : Icons.cancel,
            size: 18,
            color: record.success ? Colors.green : Colors.red,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              '${record.fromRealm} → ${record.toRealm}',
              style: const TextStyle(fontSize: 13),
            ),
          ),
          Text(
            '${(record.rate * 100).toStringAsFixed(0)}%',
            style: TextStyle(fontSize: 12, color: Colors.grey.shade700),
          ),
          const SizedBox(width: 10),
          SizedBox(
            width: 80,
            child: Text(
              _formatDate(record.createdAt),
              textAlign: TextAlign.right,
              style: TextStyle(fontSize: 11, color: Colors.grey.shade500),
            ),
          ),
        ],
      ),
    );
  }

  String _formatDate(DateTime dt) {
    final month = dt.month.toString().padLeft(2, '0');
    final day = dt.day.toString().padLeft(2, '0');
    return '$month-$day';
  }

  Widget _buildTiersTab(BuildContext context, WuxingRealmLoaded loaded) {
    final info = loaded.info;

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: loaded.tiers.length,
      itemBuilder: (context, index) {
        final tier = loaded.tiers[index];
        final isCurrent = tier.level == info.realmLevel;
        final isNext = tier.level == info.realmLevel + 1;
        final isPassed = tier.level < info.realmLevel;

        return Card(
          margin: const EdgeInsets.only(bottom: 8),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(
              color: isCurrent
                  ? Colors.green
                  : (isNext ? AppTheme.realmColor : Colors.transparent),
              width: isCurrent || isNext ? 2 : 1,
            ),
          ),
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: isPassed
                  ? Colors.green.shade100
                  : (isCurrent
                      ? Colors.green
                      : Colors.grey.shade200),
              child: Text(
                '${tier.level}',
                style: TextStyle(
                  color: isCurrent ? Colors.white : Colors.black87,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
            title: Row(
              children: [
                Text(
                  tier.name,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                if (isCurrent) ...[
                  const SizedBox(width: 8),
                  _buildTag(t('wuxing_realm.current'), Colors.green),
                ] else if (isNext) ...[
                  const SizedBox(width: 8),
                  _buildTag(t('wuxing_realm.next_target'), AppTheme.realmColor),
                ],
              ],
            ),
            subtitle: Text(tier.description),
            trailing: Text(
              '${(tier.successRate * 100).toStringAsFixed(0)}%',
              style: const TextStyle(
                fontWeight: FontWeight.w600,
                color: Colors.grey,
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildTag(String text, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        text,
        style: const TextStyle(color: Colors.white, fontSize: 10),
      ),
    );
  }
}
