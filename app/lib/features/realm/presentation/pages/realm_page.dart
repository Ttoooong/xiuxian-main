import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/visual/visual.dart';
import '../bloc/realm_bloc.dart';
import '../bloc/realm_event.dart';
import '../bloc/realm_state.dart';
import '../../data/services/realm_api_service.dart';
import '../../../auth/data/models/user_model.dart';
import '../../../../l10n/translations.dart';


/// 境界与突破页面
class RealmPage extends StatefulWidget {
  const RealmPage({super.key});

  @override
  State<RealmPage> createState() => _RealmPageState();
}

class _RealmPageState extends State<RealmPage>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => GetIt.I<RealmBloc>()..add(const LoadRealmData()),
      child: Builder(
        builder: (context) {
          return BlocListener<RealmBloc, RealmState>(
            listener: (context, state) {
              if (state is BreakthroughStarted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(state.result.message),
                    backgroundColor:
                        state.result.success ? Colors.green : Colors.red,
                  ),
                );
                if (state.result.success) {
                  _showBreakthroughFor(context, state);
                }
              } else if (state is BreakthroughCompleted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(state.result.message),
                    backgroundColor:
                        state.result.success ? Colors.green : Colors.red,
                  ),
                );
                if (state.result.success) {
                  _showBreakthroughFor(context, state);
                }
              } else if (state is RealmError) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('操作失败: ${state.message}')),
                );
              }
            },
            child: Scaffold(
              appBar: AppBar(
                title: Text(t('realm.title')),
                bottom: TabBar(
                  controller: _tabController,
                  tabs:  [
                    Tab(text: '突破'),
                    Tab(text: '${t('realm.title')}一览'),
                    Tab(text: '${t('home.tab_profile')}${t('realm.title')}'),
                  ],
                ),
              ),
              body: TabBarView(
                controller: _tabController,
                children: [
                  _buildBreakthroughTab(),
                  _buildRealmsListTab(),
                  _buildMyRealmTab(),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  /// 突破 Tab
  Widget _buildBreakthroughTab() {
    return BlocBuilder<RealmBloc, RealmState>(
      builder: (context, state) {
        if (state is RealmLoading) {
          return const Center(child: CircularProgressIndicator());
        }

        // 对于突破相关的中间状态，使用之前的数据
        RealmLoaded? loadedData;
        if (state is RealmLoaded) {
          loadedData = state;
        } else if (state is BreakthroughStarted) {
          loadedData = state.previousData;
        } else if (state is BreakthroughCompleted) {
          loadedData = state.previousData;
        }

        if (loadedData == null || loadedData.status == null) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text('无法获取突破状态'),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () {
                    context
                        .read<RealmBloc>()
                        .add(const LoadRealmData());
                  },
                  child: Text(t('common.retry')),
                ),
              ],
            ),
          );
        }

        final status = loadedData.status!;

        return RefreshIndicator(
          onRefresh: () async {
            context.read<RealmBloc>().add(const LoadRealmData());
          },
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                // 当前境界
                _buildCurrentRealmCard(status.currentRealm),
                const SizedBox(height: 16),

                // 突破箭头
                _buildBreakthroughArrow(status.canBreakthrough),
                const SizedBox(height: 16),

                // 目标境界
                _buildTargetRealmCard(
                    status.targetRealm, status.canBreakthrough),
                const SizedBox(height: 24),

                // 突破原因/状态
                _buildStatusMessage(status),
                const SizedBox(height: 16),

                // 突破按钮或任务进度
                if (status.task != null)
                  _buildTaskProgress(status.task!)
                else if (status.canBreakthrough)
                  _buildBreakthroughButton()
                else
                  _buildCannotBreakthroughReason(status.reason),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildCurrentRealmCard(RealmModel realm) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            // Plan 4: procedural realm emblem replaces the gradient box.
            RealmEmblemWidget(tier: realm.level, size: 80),
            const SizedBox(height: 16),
            Text("当前${t('realm.title')}", style: TextStyle(color: Colors.grey)),
            const SizedBox(height: 8),
            Text(
              realm.name,
              style: const TextStyle(
                  fontSize: 28, fontWeight: FontWeight.bold),
            ),
            Text(
              "${t('realm.title')}等级 Lv.${realm.level}",
              style: TextStyle(color: Colors.grey.shade600),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBreakthroughArrow(bool canBreakthrough) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Container(
          width: 60,
          height: 2,
          color: Colors.grey.shade300,
        ),
        Icon(
          Icons.arrow_downward,
          color: canBreakthrough ? AppTheme.trueQiColor : Colors.grey,
          size: 32,
        ),
        Container(
          width: 60,
          height: 2,
          color: Colors.grey.shade300,
        ),
      ],
    );
  }

  Widget _buildTargetRealmCard(RealmModel realm, bool canBreakthrough) {
    final color = canBreakthrough ? Colors.green : Colors.grey;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            // Plan 4: target tier emblem. Wrapped in Opacity so a locked
            // target reads visually dimmer without losing the badge shape.
            Opacity(
              opacity: canBreakthrough ? 1.0 : 0.35,
              child: RealmEmblemWidget(tier: realm.level, size: 80),
            ),
            const SizedBox(height: 16),
            Text('目标 ${t('realm.title')}',
                style: TextStyle(color: Colors.grey)),
            const SizedBox(height: 8),
            Text(
              realm.name,
              style: TextStyle(
                  fontSize: 28,
                  fontWeight: FontWeight.bold,
                  color: color),
            ),
            Text(
              '需要 ${realm.requiredTrueQi ?? 0} ${t('common.qi')}',
              style: TextStyle(color: Colors.grey.shade600),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatusMessage(BreakthroughStatus status) {
    if (status.task != null) {
      return Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.blue.shade50,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          children: [
            const Icon(Icons.hourglass_top, color: Colors.blue),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    "突破\${t('task.title')}进行中",
                    style: TextStyle(
                        fontWeight: FontWeight.w600,
                        color: Colors.blue),
                  ),
                  Text(
                    '${t('common.done')} ${t('task.title')} 进度即可突破',
                    style: TextStyle(
                        fontSize: 12, color: Colors.blue.shade700),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }

    if (status.canBreakthrough) {
      return Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.green.shade50,
          borderRadius: BorderRadius.circular(12),
        ),
        child:  Row(
          children: [
            Icon(Icons.check_circle, color: Colors.green),
            SizedBox(width: 12),
            Text(
              '条件满足，可以突破！',
              style: TextStyle(
                  fontWeight: FontWeight.w600, color: Colors.green),
            ),
          ],
        ),
      );
    }

    return const SizedBox.shrink();
  }

  Widget _buildTaskProgress(BreakthroughTask task) {
    final progress = task.progress;
    final color =
        progress.overall >= 100 ? Colors.green : AppTheme.realmColor;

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
                  '${t('task.title')} 进度',
                  style: TextStyle(
                      fontSize: 16, fontWeight: FontWeight.w600),
                ),
                Text(
                  '${progress.overall.toStringAsFixed(1)}%',
                  style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                    color: color,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),

            // 总体进度条
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: progress.overall / 100,
                minHeight: 8,
                backgroundColor: Colors.grey.shade200,
                valueColor: AlwaysStoppedAnimation(color),
              ),
            ),
            const SizedBox(height: 20),

            // 各项任务
            if (progress.steps.required > 0)
              _buildProgressItem(
                  t('health.steps'), progress.steps, Icons.directions_walk),
            if (progress.running.required > 0)
              _buildProgressItem(
                  t('health.running'), progress.running, Icons.directions_run),
            if (progress.cycling.required > 0)
              _buildProgressItem(
                  t('health.cycling'), progress.cycling, Icons.directions_bike),
            if (progress.exercise.required > 0)
              _buildProgressItem(
                  t('health.exercise'), progress.exercise, Icons.fitness_center),

            const SizedBox(height: 16),

            // 完成突破按钮
            if (progress.overall >= 100)
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () {
                    context
                        .read<RealmBloc>()
                        .add(CompleteBreakthrough(task.id));
                  },
                  icon: const Icon(Icons.celebration),
                  label: Text('${t('common.done')} 突破'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.green,
                    padding:
                        const EdgeInsets.symmetric(vertical: 16),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildProgressItem(
      String label, ProgressItem progress, IconData icon) {
    final percent = progress.percent.clamp(0, 100);
    final color =
        percent >= 100 ? Colors.green : AppTheme.realmColor;

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          Icon(icon, size: 20, color: Colors.grey.shade600),
          const SizedBox(width: 8),
          Expanded(
            flex: 2,
            child: Text(label),
          ),
          Expanded(
            flex: 5,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: percent / 100,
                minHeight: 6,
                backgroundColor: Colors.grey.shade200,
                valueColor: AlwaysStoppedAnimation(color),
              ),
            ),
          ),
          const SizedBox(width: 8),
          SizedBox(
            width: 60,
            child: Text(
              '${progress.current}/${progress.required}',
              style: TextStyle(
                  fontSize: 12, color: Colors.grey.shade600),
              textAlign: TextAlign.right,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBreakthroughButton() {
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton.icon(
        onPressed: () {
          context.read<RealmBloc>().add(const StartBreakthrough());
        },
        icon: const Icon(Icons.rocket_launch),
        label: Text('开始突破'),
        style: ElevatedButton.styleFrom(
          backgroundColor: AppTheme.realmColor,
          padding: const EdgeInsets.symmetric(vertical: 16),
        ),
      ),
    );
  }

  Widget _buildCannotBreakthroughReason(String? reason) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.orange.shade50,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          const Icon(Icons.warning_amber, color: Colors.orange),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              reason ?? '无法突破',
              style: const TextStyle(color: Colors.orange),
            ),
          ),
        ],
      ),
    );
  }

  /// 境界一览 Tab
  Widget _buildRealmsListTab() {
    return BlocBuilder<RealmBloc, RealmState>(
      builder: (context, state) {
        if (state is RealmLoading) {
          return const Center(child: CircularProgressIndicator());
        }

        RealmLoaded? loadedData;
        if (state is RealmLoaded) {
          loadedData = state;
        } else if (state is BreakthroughStarted) {
          loadedData = state.previousData;
        } else if (state is BreakthroughCompleted) {
          loadedData = state.previousData;
        }

        if (loadedData == null) {
          return const Center(child: CircularProgressIndicator());
        }

        return RefreshIndicator(
          onRefresh: () async {
            context.read<RealmBloc>().add(const LoadRealmData());
          },
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            // ignore: deprecated_member_use
            cacheExtent: 200,
            itemCount: loadedData.allRealms.length,
            itemBuilder: (context, index) {
              final realm = loadedData!.allRealms[index];
              final isCurrentRealm = loadedData.userRealm != null &&
                  loadedData.userRealm!.realmLevel == realm.level;
              final isNextRealm = loadedData.userRealm != null &&
                  loadedData.userRealm!.realmLevel + 1 == realm.level;

              return _buildRealmListItem(
                  realm, isCurrentRealm, isNextRealm);
            },
          ),
        );
      },
    );
  }

  Widget _buildRealmListItem(
      RealmConfig realm, bool isCurrent, bool isNext) {
    Color borderColor = Colors.transparent;
    if (isCurrent) borderColor = Colors.green;
    if (isNext) borderColor = AppTheme.trueQiColor;

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: borderColor, width: 2),
      ),
      child: ListTile(
        leading: SizedBox(
          width: 48,
          height: 48,
          child: Stack(
            alignment: Alignment.center,
            children: [
              // Plan 4: each realm-list row gets its own emblem at
              // appropriate complexity. Slightly dim non-current rows.
              Opacity(
                opacity: isCurrent || isNext ? 1.0 : 0.55,
                child: RealmEmblemWidget(
                  tier: realm.level.clamp(1, 8),
                  size: 48,
                ),
              ),
            ],
          ),
        ),
        title: Row(
          children: [
            Text(
              realm.name,
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            if (isCurrent) ...[
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(
                    horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: Colors.green,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  '当前',
                  style:
                      TextStyle(color: Colors.white, fontSize: 10),
                ),
              ),
            ],
            if (isNext) ...[
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(
                    horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: AppTheme.trueQiColor,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  '下一目标',
                  style:
                      TextStyle(color: Colors.white, fontSize: 10),
                ),
              ),
            ],
          ],
        ),
        subtitle: Text('突破需要: ${realm.qiRequired} ${t('common.qi')}'),
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text("${t('task.title')}要求", style: TextStyle(fontSize: 10, color: Colors.grey)),
            Builder(builder: (context) {
              final task = realm.task;
              final parts = <String>[];
              if (task.steps > 0) parts.add('${t('health.steps')}${task.steps}');
              if (task.running > 0) parts.add('${t('health.running')}${task.running}次');
              return Text(parts.join(' '), style: const TextStyle(fontSize: 11));
            }),
          ],
        ),
      ),
    );
  }

  /// 我的境界 Tab
  Widget _buildMyRealmTab() {
    return BlocBuilder<RealmBloc, RealmState>(
      builder: (context, state) {
        RealmLoaded? loadedData;
        if (state is RealmLoaded) {
          loadedData = state;
        } else if (state is BreakthroughStarted) {
          loadedData = state.previousData;
        } else if (state is BreakthroughCompleted) {
          loadedData = state.previousData;
        }

        if (loadedData == null || loadedData.userRealm == null) {
          if (state is RealmLoading) {
            return const Center(child: CircularProgressIndicator());
          }
          return  Center(child: Text('无法获取 ${t('realm.title')} 信息'));
        }

        final user = loadedData.userRealm!;

        return RefreshIndicator(
          onRefresh: () async {
            context.read<RealmBloc>().add(const LoadRealmData());
          },
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                // 主境界卡片
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(32),
                    child: Column(
                      children: [
                        // Plan 4: large animated emblem on the user's
                        // "我的境界" tab.
                        RealmEmblemWidget(
                          tier: user.realmLevel.clamp(1, 8),
                          size: 120,
                        ),
                        const SizedBox(height: 24),
                        Text(
                          user.realmName,
                          style: const TextStyle(
                              fontSize: 32,
                              fontWeight: FontWeight.bold),
                        ),
                        const SizedBox(height: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 16, vertical: 8),
                          decoration: BoxDecoration(
                            color:
                                AppTheme.realmColor.withValues(alpha:0.1),
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            'Lv.${user.realmLevel}',
                            style: const TextStyle(
                                color: AppTheme.realmColor,
                                fontWeight: FontWeight.w600),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 16),

                // 统计信息
                Row(
                  children: [
                    Expanded(
                      child: _buildStatCard(
                        '${t('realm.title')} 倍率',
                        '${user.multiplier}x',
                        Icons.trending_up,
                        AppTheme.realmColor,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _buildStatCard(
                        '突破次数',
                        '${user.breakthroughCount}',
                        Icons.arrow_upward,
                        Colors.orange,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: _buildStatCard(
                        '当前 ${t('common.qi')}',
                        '${user.currentQi}',
                        Icons.bolt,
                        AppTheme.trueQiColor,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _buildStatCard(
                        '累计 ${t('common.qi')}',
                        '${user.totalQi}',
                        Icons.all_inclusive,
                        Colors.blue,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildStatCard(
      String label, String value, IconData icon, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            Icon(icon, color: color, size: 28),
            const SizedBox(height: 8),
            Text(
              value,
              style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                  color: color),
            ),
            Text(label,
                style: TextStyle(
                    fontSize: 12, color: Colors.grey.shade600)),
          ],
        ),
      ),
    );
  }

  /// Plan 4: trigger the full-screen breakthrough overlay for a successful
  /// breakthrough state. Safe to call from both [BreakthroughStarted] and
  /// [BreakthroughCompleted] — they share the same `previousData` shape.
  Future<void> _showBreakthroughFor(
      BuildContext context, RealmState state) async {
    final effect = computeBreakthroughEffect(state);
    if (effect == null) return;
    await showBreakthrough(
      context,
      fromRealm: effect.from,
      toRealm: effect.to,
      tier: effect.tier,
    );
  }
}

/// Plan 4: pure helper that extracts `(from, to, tier)` for the breakthrough
/// overlay from a [RealmState]. Returns `null` when the overlay should not
/// play (wrong state, missing data, no tier change).
///
/// Exposed at top level so unit tests can exercise the branching without
/// standing up a full widget tree.
({String from, String to, int tier})? computeBreakthroughEffect(
    RealmState state) {
  RealmLoaded? prev;
  if (state is BreakthroughStarted) {
    prev = state.previousData;
  } else if (state is BreakthroughCompleted) {
    prev = state.previousData;
  } else {
    return null;
  }
  if (prev?.status == null) return null;

  final currentRealm = prev!.status!.currentRealm;
  final targetRealm = prev.status!.targetRealm;

  // Prefer the server-returned newRealm when present (Complete path).
  String toRealmName;
  int newTier;
  if (state is BreakthroughCompleted && state.result.newRealm != null) {
    toRealmName = state.result.newRealm!.name;
    newTier = state.result.newRealm!.level;
  } else {
    toRealmName = targetRealm.name;
    newTier = targetRealm.level;
  }

  // Guard: skip the overlay if no actual tier change happened (defensive
  // against backend bugs that report success without changing realm).
  if (newTier == currentRealm.level) return null;

  return (from: currentRealm.name, to: toRealmName, tier: newTier);
}
