import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../bloc/realm_bloc.dart';
import '../bloc/realm_event.dart';
import '../bloc/realm_state.dart';
import '../../data/services/realm_api_service.dart';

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
              } else if (state is BreakthroughCompleted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(state.result.message),
                    backgroundColor:
                        state.result.success ? Colors.green : Colors.red,
                  ),
                );
              } else if (state is RealmError) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('操作失败: ${state.message}')),
                );
              }
            },
            child: Scaffold(
              appBar: AppBar(
                title: const Text('境界'),
                bottom: TabBar(
                  controller: _tabController,
                  tabs: const [
                    Tab(text: '突破'),
                    Tab(text: '境界一览'),
                    Tab(text: '我的境界'),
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
                const Text('无法获取突破状态'),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () {
                    context
                        .read<RealmBloc>()
                        .add(const LoadRealmData());
                  },
                  child: const Text('重试'),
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

  Widget _buildCurrentRealmCard(RealmInfo realm) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    AppTheme.realmColor,
                    AppTheme.realmColor.withValues(alpha:0.7),
                  ],
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: const Icon(Icons.auto_awesome,
                  color: Colors.white, size: 40),
            ),
            const SizedBox(height: 16),
            const Text('当前境界',
                style: TextStyle(color: Colors.grey)),
            const SizedBox(height: 8),
            Text(
              realm.name,
              style: const TextStyle(
                  fontSize: 28, fontWeight: FontWeight.bold),
            ),
            Text(
              '境界等级 Lv.${realm.level}',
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

  Widget _buildTargetRealmCard(RealmInfo realm, bool canBreakthrough) {
    final color = canBreakthrough ? Colors.green : Colors.grey;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [color, color.withValues(alpha:0.7)],
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Icon(
                canBreakthrough ? Icons.arrow_upward : Icons.lock,
                color: Colors.white,
                size: 40,
              ),
            ),
            const SizedBox(height: 16),
            const Text('目标境界',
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
              '需要 ${realm.qiRequired ?? 0} 真气',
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
                  const Text(
                    '突破任务进行中',
                    style: TextStyle(
                        fontWeight: FontWeight.w600,
                        color: Colors.blue),
                  ),
                  Text(
                    '完成任务进度即可突破',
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
        child: const Row(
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
                const Text(
                  '任务进度',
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
                  '步数', progress.steps, Icons.directions_walk),
            if (progress.running.required > 0)
              _buildProgressItem(
                  '跑步', progress.running, Icons.directions_run),
            if (progress.cycling.required > 0)
              _buildProgressItem(
                  '骑行', progress.cycling, Icons.directions_bike),
            if (progress.exercise.required > 0)
              _buildProgressItem(
                  '运动', progress.exercise, Icons.fitness_center),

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
                  label: const Text('完成突破'),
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
        label: const Text('开始突破'),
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
        leading: Container(
          width: 48,
          height: 48,
          decoration: BoxDecoration(
            color: isCurrent
                ? Colors.green.withValues(alpha:0.1)
                : isNext
                    ? AppTheme.trueQiColor.withValues(alpha:0.1)
                    : AppTheme.realmColor.withValues(alpha:0.1),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Center(
            child: Text(
              '${realm.level}',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: isCurrent
                    ? Colors.green
                    : isNext
                        ? AppTheme.trueQiColor
                        : AppTheme.realmColor,
              ),
            ),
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
                child: const Text(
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
                child: const Text(
                  '下一目标',
                  style:
                      TextStyle(color: Colors.white, fontSize: 10),
                ),
              ),
            ],
          ],
        ),
        subtitle: Text('突破需要: ${realm.qiRequired} 真气'),
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            const Text('任务要求',
                style: TextStyle(fontSize: 10, color: Colors.grey)),
            Text(
              '${realm.task.steps > 0 ? "步数${realm.task.steps}" : ""}'
              '${realm.task.running > 0 ? " 跑步${realm.task.running}次" : ""}',
              style: const TextStyle(fontSize: 11),
            ),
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
          return const Center(child: Text('无法获取境界信息'));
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
                        Container(
                          width: 120,
                          height: 120,
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                              colors: [
                                AppTheme.realmColor,
                                AppTheme.realmColor.withValues(alpha:0.7),
                              ],
                            ),
                            borderRadius: BorderRadius.circular(30),
                            boxShadow: [
                              BoxShadow(
                                color: AppTheme.realmColor
                                    .withValues(alpha:0.3),
                                blurRadius: 20,
                                offset: const Offset(0, 10),
                              ),
                            ],
                          ),
                          child: const Icon(Icons.auto_awesome,
                              color: Colors.white, size: 60),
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
                            style: TextStyle(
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
                        '境界倍率',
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
                        '当前真气',
                        '${user.currentQi}',
                        Icons.bolt,
                        AppTheme.trueQiColor,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _buildStatCard(
                        '累计真气',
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
}
