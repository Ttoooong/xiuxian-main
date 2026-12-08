import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/config/game_config_service.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/visual/visual.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/app_snackbar.dart';
import '../../../../core/widgets/app_dialog.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../../../auth/presentation/bloc/auth_state.dart';
import '../../../auth/data/models/user_model.dart';
import '../../../health/data/services/auto_sync_service.dart';
import '../../../realm/data/services/realm_api_service.dart';
import '../../../item/data/services/item_api_service.dart';
import '../../../item/data/models/item_model.dart';
import '../../../../core/network/api_client.dart';
import '../bloc/home_bloc.dart';
import '../bloc/home_event.dart';
import '../bloc/home_state.dart';
import '../../../../l10n/translations.dart';


/// 首页
class HomePage extends StatefulWidget {
  const HomePage({super.key});

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  int _currentIndex = 0;
  StreamSubscription<AutoSyncResult>? _autoSyncSub;

  @override
  void initState() {
    super.initState();
    // 监听自动同步结果，同步成功时显示提示
    _autoSyncSub = GetIt.I<AutoSyncService>().onSyncResult.listen((result) {
      if (!mounted) return;
      if (result.success && result.steps > 0) {
        AppSnackbar.success(
          context,
          tf('home.sync_result', {
            'exercise': t('health.exercise'),
            'sync': t('home.sync'),
            'steps': '${result.steps}',
            'earnedQi': '${result.earnedQi}',
            'qi': t('common.qi'),
          }),
        );
      } else if (result.noPermission) {
        AppSnackbar.showWithAction(
          context,
          tf('home.sync_no_permission', {'settings': t('settings.title')}),
          tf('home.go_to_settings', {'settings': t('settings.title')}),
          () => context.push('/health'),
        );
      } else if (result.error != null) {
        AppSnackbar.error(
          context,
          tf('home.sync_failed', {'error': '${result.error}'}),
        );
      }
    });
  }

  @override
  void dispose() {
    _autoSyncSub?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => GetIt.I<HomeBloc>()..add(const LoadHomeData()),
      child: Scaffold(
        body: BlocListener<AuthBloc, AuthState>(
          listenWhen: (previous, current) {
            // 当认证状态变化时（如刷新用户信息），重新加载首页数据
            return previous != current && current is AuthAuthenticated;
          },
          listener: (context, state) {
            context.read<HomeBloc>().add(const RefreshHomeData());
          },
          child: IndexedStack(
            index: _currentIndex,
            children:  [
              _PracticeTab(), // 修炼
              _RealmTab(), // 境界
              _ProfileTab(), // 我的
            ],
          ),
        ),
        bottomNavigationBar: _buildBottomNav(),
      ),
    );
  }

  Widget _buildBottomNav() {
    return BottomNavigationBar(
      currentIndex: _currentIndex,
      onTap: (index) => setState(() => _currentIndex = index),
      items:  [
        BottomNavigationBarItem(
          icon: Icon(Icons.self_improvement),
          label: t('home.tab_practice'),
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.auto_awesome),
          label: t('realm.title'),
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.person),
          label: t('home.tab_profile'),
        ),
      ],
    );
  }
}

/// 修炼 Tab
class _PracticeTab extends StatelessWidget {
  const _PracticeTab();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<HomeBloc, HomeState>(
      builder: (context, homeState) {
        if (homeState is HomeError) {
          return ErrorView(
            message: t('common.load_failed'),
            detail: homeState.message,
            onRetry: () => context.read<HomeBloc>().add(const LoadHomeData()),
          );
        }

        final user = homeState is HomeLoaded ? homeState.user : null;
        final notificationCount =
            homeState is HomeLoaded ? homeState.notificationCount : 0;

        return CustomScrollView(
          slivers: [
            SliverAppBar(
              expandedHeight: 280,
              floating: false,
              pinned: true,
              flexibleSpace: FlexibleSpaceBar(
                background: _buildHeader(context, user, notificationCount),
              ),
            ),
            SliverPadding(
              padding: const EdgeInsets.all(16),
              sliver: SliverList(
                delegate: SliverChildListDelegate([
                  _buildTrueQiCard(context, user),
                  const SizedBox(height: 16),
                  _buildStepsCard(context, user),
                  const SizedBox(height: 16),
                  _buildQuickActions(context),
                ]),
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _buildHeader(
      BuildContext context, UserModel? user, int notificationCount) {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Theme.of(context).primaryColor,
            Theme.of(context).primaryColor.withValues(alpha:0.8),
          ],
        ),
      ),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  CircleAvatar(
                    radius: 24,
                    backgroundColor: Colors.white.withValues(alpha:0.2),
                    backgroundImage: user?.avatar != null && user!.avatar!.isNotEmpty
                        ? NetworkImage(user.avatar!)
                        : null,
                    child: user?.avatar == null || user!.avatar!.isEmpty
                        ? const Icon(Icons.person, color: Colors.white)
                        : null,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.nickname ?? t('common.cultivator'),
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 18,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          user?.realm?.name ?? '练气期一层',
                          style: TextStyle(
                            color: Colors.white.withValues(alpha:0.9),
                            fontSize: 14,
                          ),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    icon: Stack(
                      children: [
                        const Icon(Icons.notifications_outlined,
                            color: Colors.white),
                        if (notificationCount > 0)
                          Positioned(
                            right: 0,
                            top: 0,
                            child: Container(
                              padding: const EdgeInsets.all(2),
                              decoration: const BoxDecoration(
                                  color: Colors.red,
                                  shape: BoxShape.circle),
                              constraints: const BoxConstraints(
                                  minWidth: 14, minHeight: 14),
                              child: Text('$notificationCount',
                                  style: const TextStyle(
                                      color: Colors.white, fontSize: 9),
                                  textAlign: TextAlign.center),
                            ),
                          ),
                      ],
                    ),
                    onPressed: () => context.push('/notification'),
                  ),
                ],
              ),
              const Spacer(),
              Center(
                child: Column(
                  children: [
                    Text(
                      t('home.today_qi'),
                      style: TextStyle(color: Colors.white70, fontSize: 14),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      '${user?.trueQi ?? 0}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 48,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${t('realm.title')} 加成 ${(user?.realm?.multiplier ?? 1.0).toStringAsFixed(1)}x',
                      style: const TextStyle(
                          color: Colors.white70, fontSize: 12),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTrueQiCard(BuildContext context, UserModel? user) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: AppTheme.trueQiColor.withValues(alpha:0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: const Icon(Icons.bolt, color: AppTheme.trueQiColor),
                ),
                const SizedBox(width: 12),
                Text(t('home.qi_overview'),
                    style:
                        TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
              ],
            ),
            const SizedBox(height: 20),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildStatItem(
                    '今日 ${t('common.qi')}', '${user?.trueQi ?? 0}', AppTheme.trueQiColor),
                Container(
                    width: 1, height: 40, color: Colors.grey.shade300),
                _buildStatItem(
                    t('home.total_steps'), '${user?.totalSteps ?? 0}', AppTheme.stepsColor),
                Container(
                    width: 1, height: 40, color: Colors.grey.shade300),
                _buildStatItem('累计道日', '${(user?.totalSteps ?? 0) ~/ 8000}', AppTheme.realmColor),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatItem(String label, String value, Color color) {
    return Column(
      children: [
        Text(
          value,
          style: TextStyle(
            fontSize: 24,
            fontWeight: FontWeight.bold,
            color: color,
          ),
        ),
        const SizedBox(height: 4),
        Text(label,
            style: TextStyle(fontSize: 12, color: Colors.grey.shade600)),
      ],
    );
  }

  Widget _buildStepsCard(BuildContext context, UserModel? user) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: AppTheme.stepsColor.withValues(alpha:0.1),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child:
                          const Icon(Icons.directions_walk, color: AppTheme.stepsColor),
                    ),
                    const SizedBox(width: 12),
                    Text(t('home.today_steps'),
                        style: TextStyle(
                            fontSize: 16, fontWeight: FontWeight.w600)),
                  ],
                ),
                TextButton(
                  onPressed: () => context.push('/health'),
                  child: Text(t('home.sync')),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  '${user?.dailySteps ?? 0}',
                  style: const TextStyle(
                    fontSize: 36,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(width: 8),
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Text(
                    '/ ${GetIt.I<GameConfigService>().stepGoal} 步',
                    style:
                        TextStyle(fontSize: 14, color: Colors.grey.shade600),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: (user?.dailySteps ?? 0) / GetIt.I<GameConfigService>().stepGoal,
                backgroundColor: Colors.grey.shade200,
                valueColor:
                    const AlwaysStoppedAnimation<Color>(AppTheme.stepsColor),
                minHeight: 8,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildQuickActions(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('快捷功能',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildActionButton(Icons.history, t('home.qi_history'),
                    AppTheme.trueQiColor, () {
                  context.push('/trueqi-log');
                }),
                _buildActionButton(Icons.health_and_safety, t('home.health_sync'),
                    AppTheme.stepsColor, () {
                  context.push('/health');
                }),
                _buildActionButton(
                    Icons.leaderboard, t('home.ranking'), AppTheme.realmColor, () {
                  context.push('/rank');
                }),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildActionButton(Icons.group, '宗门', AppTheme.sectColor, () {
                  context.push('/sect');
                }),
                _buildActionButton(
                    Icons.fitness_center, t('skill.title'), AppTheme.realmColor, () {
                  context.push('/skill');
                }),
                _buildActionButton(
                    Icons.medication, '灵丹', AppTheme.trueQiColor, () {
                  context.push('/pill');
                }),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildActionButton(
                    Icons.emoji_events, t('achievement.title'), AppTheme.trueQiColor, () {
                  context.push('/achievement');
                }),
                _buildActionButton(Icons.chat, '消息', AppTheme.sectColor, () {
                  context.push('/chat');
                }),
                _buildActionButton(
                    Icons.notifications, t('notification.title'), AppTheme.realmColor, () {
                  context.push('/notification');
                }),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildActionButton(Icons.assignment, t('task.title'), Colors.teal, () {
                  context.push('/task');
                }),
                _buildActionButton(
                    Icons.flash_on, t('heaven_trial.title'), Colors.deepPurple, () {
                  context.push('/heaven-trial');
                }),
                _buildActionButton(Icons.people, t('friend.title'), Colors.pink, () {
                  context.push('/friend');
                }),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildActionButton(Icons.inventory_2, '物品', Colors.indigo, () {
                  context.push('/items');
                }),
                _buildActionButton(
                    Icons.card_giftcard, t('home.check_in'), Colors.amber, () {
                  _showCheckinDialog(context);
                }),
                const SizedBox(width: 56), // 占位保持对齐
              ],
            ),
            const SizedBox(height: 20),
            _buildSectionDivider(t('jianghu.section_title')),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildActionButton(
                    Icons.public, t('jianghu.nav_jianghu'), AppTheme.sectColor, () {
                  context.push('/jianghu');
                }),
                _buildActionButton(
                    Icons.auto_awesome, t('jianghu.nav_realm'), AppTheme.realmColor,
                    () {
                  context.push('/wuxing-realm');
                }),
                _buildActionButton(
                    Icons.auto_stories, t('jianghu.nav_story'), Colors.teal, () {
                  context.push('/story');
                }),
                _buildActionButton(
                    Icons.menu_book, t('jianghu.nav_codex'), Colors.deepPurple, () {
                  context.push('/codex');
                }),
              ],
            ),
          ],
        ),
      ),
    );
  }

  /// 分组标题（带左侧竖线）
  Widget _buildSectionDivider(String title) {
    return Row(
      children: [
        Container(
          width: 3,
          height: 14,
          decoration: BoxDecoration(
            color: AppTheme.realmColor,
            borderRadius: BorderRadius.circular(2),
          ),
        ),
        const SizedBox(width: 8),
        Text(
          title,
          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
        ),
      ],
    );
  }

  Widget _buildActionButton(
      IconData icon, String label, Color color, VoidCallback onTap) {
    return Semantics(
      button: true,
      label: label,
      child: GestureDetector(
        onTap: onTap,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                color: color.withValues(alpha:0.1),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Icon(icon, color: color),
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: 68,
              child: Text(
                label,
                style: const TextStyle(fontSize: 12),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showCheckinDialog(BuildContext context) {
    final state = context.read<HomeBloc>().state;
    final alreadyCheckedIn = state is HomeLoaded && state.checkedIn;

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(tf('home.daily_check_in', {'checkIn': t('home.check_in')})),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              alreadyCheckedIn ? Icons.check_circle : Icons.card_giftcard,
              size: 64,
              color: alreadyCheckedIn ? Colors.green : Colors.amber,
            ),
            const SizedBox(height: 16),
            Text(
              alreadyCheckedIn
                  ? t('home.checked_in')
                  : tf('home.check_in_reward', {'checkIn': t('home.check_in'), 'copper': t('common.copper')}),
              style: const TextStyle(fontSize: 16),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(t('common.close')),
          ),
          if (!alreadyCheckedIn)
            ElevatedButton(
              onPressed: () {
                Navigator.pop(ctx);
                context.read<HomeBloc>().add(const DoCheckIn());
                // Plan 4 T2.5 / T3.6：触发签到连击特效
                // 当前 API 未返回 streak 字段，默认 1；后续 API 接入后可
                // 从 bloc state 取真实值。
                showCheckinStreak(context, days: 1);
              },
              child: Text(t('home.check_in')),
            ),
        ],
      ),
    );
  }
}

/// 境界 Tab
class _RealmTab extends StatelessWidget {
  const _RealmTab();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<HomeBloc, HomeState>(
      builder: (context, homeState) {
        if (homeState is HomeError) {
          return ErrorView(
            message: t('common.load_failed'),
            detail: homeState.message,
            onRetry: () => context.read<HomeBloc>().add(const LoadHomeData()),
          );
        }

        final user = homeState is HomeLoaded ? homeState.user : null;
        final realm = homeState is HomeLoaded ? homeState.realm : null;
        final breakthroughStatus =
            homeState is HomeLoaded ? homeState.breakthroughStatus : null;

        return CustomScrollView(
          slivers: [
             SliverAppBar(
              title: Text(t('realm.title')),
              floating: true,
            ),
            SliverPadding(
              padding: const EdgeInsets.all(16),
              sliver: SliverList(
                delegate: SliverChildListDelegate([
                  _buildRealmInfoCard(context, realm, breakthroughStatus),
                  const SizedBox(height: 16),
                  _buildBreakthroughCard(context, breakthroughStatus),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: () => context.push('/realm'),
                      icon: const Icon(Icons.arrow_forward),
                      label: Text(tf('home.view_full_realm', {'realmTitle': t('realm.title')})),
                    ),
                  ),
                ]),
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _buildRealmInfoCard(BuildContext context, RealmModel? realm,
      BreakthroughStatus? breakthroughStatus) {
    final nextRealmName = breakthroughStatus?.targetRealm.name ?? '练气期二层';
    final requiredQi = breakthroughStatus?.targetRealm.qiRequired?.toString() ?? '100';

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
              child:
                  const Icon(Icons.auto_awesome, color: Colors.white, size: 40),
            ),
            const SizedBox(height: 16),
            Text(
              realm?.name ?? '练气期一层',
              style:
                  const TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Text(
              tf('home.realm_multiplier', {'realmTitle': t('realm.title'), 'multiplier': (realm?.multiplier ?? 1.0).toStringAsFixed(1)}),
              style: TextStyle(fontSize: 14, color: Colors.grey.shade600),
            ),
            const SizedBox(height: 24),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildInfoItem(t('home.next_realm'), nextRealmName),
                Container(
                    width: 1, height: 30, color: Colors.grey.shade300),
                _buildInfoItem(tf('home.required_qi_label', {'qi': t('common.qi')}), requiredQi),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildInfoItem(String label, String value) {
    return Column(
      children: [
        Text(value,
            style:
                const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
        const SizedBox(height: 4),
        Text(label,
            style: TextStyle(fontSize: 12, color: Colors.grey.shade600)),
      ],
    );
  }

  Widget _buildBreakthroughCard(
      BuildContext context, BreakthroughStatus? breakthroughStatus) {
    final task = breakthroughStatus?.task;
    final progress = task?.progress;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(tf('home.breakthrough_task_label', {'taskTitle': t('task.title')}),
                    style:
                        TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                if (progress != null)
                  Text(
                    '总进度 ${(progress.overall * 100).toInt()}%',
                    style: const TextStyle(
                        fontSize: 12,
                        color: AppTheme.realmColor,
                        fontWeight: FontWeight.w500),
                  ),
              ],
            ),
            const SizedBox(height: 16),
            if (progress != null) ...[
              _buildProgressTaskItem(
                t('health.steps'),
                '${progress.steps.current}/${progress.steps.required}',
                progress.steps.percent,
              ),
              _buildProgressTaskItem(
                t('health.running'),
                '${progress.running.current}/${progress.running.required}',
                progress.running.percent,
              ),
              _buildProgressTaskItem(
                t('health.cycling'),
                '${progress.cycling.current}/${progress.cycling.required}',
                progress.cycling.percent,
              ),
              _buildProgressTaskItem(
                t('health.exercise'),
                '${progress.exercise.current}/${progress.exercise.required}',
                progress.exercise.percent,
              ),
            ] else ...[
              _buildTaskItem(t('health.steps'), t('common.loading'), false),
              _buildTaskItem(t('health.running'), t('common.loading'), false),
              _buildTaskItem(t('health.cycling'), t('common.loading'), false),
              _buildTaskItem(t('health.exercise'), t('common.loading'), false),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildProgressTaskItem(
      String title, String detail, double percent) {
    final isCompleted = percent >= 1.0;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                isCompleted ? Icons.check_circle : Icons.radio_button_unchecked,
                color: isCompleted ? AppTheme.successColor : Colors.grey,
                size: 20,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  title,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w500,
                    decoration: isCompleted ? TextDecoration.lineThrough : null,
                    color: isCompleted ? Colors.grey : null,
                  ),
                ),
              ),
              Text(
                detail,
                style: TextStyle(
                  fontSize: 12,
                  color: Colors.grey.shade600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: percent.clamp(0.0, 1.0),
              backgroundColor: Colors.grey.shade200,
              valueColor: AlwaysStoppedAnimation<Color>(
                isCompleted ? AppTheme.successColor : AppTheme.realmColor,
              ),
              minHeight: 4,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTaskItem(String title, String description, bool completed) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Icon(
            completed ? Icons.check_circle : Icons.radio_button_unchecked,
            color: completed ? AppTheme.successColor : Colors.grey,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w500,
                    decoration:
                        completed ? TextDecoration.lineThrough : null,
                    color: completed ? Colors.grey : null,
                  ),
                ),
                Text(
                  description,
                  style: TextStyle(
                    fontSize: 12,
                    color: Colors.grey.shade600,
                    decoration:
                        completed ? TextDecoration.lineThrough : null,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// 我的 Tab
class _ProfileTab extends StatefulWidget {
  const _ProfileTab();

  @override
  State<_ProfileTab> createState() => _ProfileTabState();
}

class _ProfileTabState extends State<_ProfileTab> {
  final _itemApi = GetIt.instance<ItemApiService>();
  Map<String, dynamic>? _currency;

  @override
  void initState() {
    super.initState();
    _loadCurrency();
  }

  Future<void> _loadCurrency() async {
    try {
      final data = await _itemApi.getCurrency();
      if (mounted) setState(() => _currency = data);
    } catch (_) {
      debugPrint('加载货币信息失败');
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<HomeBloc, HomeState>(
      builder: (context, homeState) {
        if (homeState is HomeError) {
          return ErrorView(
            message: t('common.load_failed'),
            detail: homeState.message,
            onRetry: () => context.read<HomeBloc>().add(const LoadHomeData()),
          );
        }

        final user = homeState is HomeLoaded ? homeState.user : null;

        return CustomScrollView(
          slivers: [
             SliverAppBar(
              title: Text(t('home.tab_profile')),
              floating: true,
            ),
            SliverPadding(
              padding: const EdgeInsets.all(16),
              sliver: SliverList(
                delegate: SliverChildListDelegate([
                  _buildProfileCard(context, user),
                  const SizedBox(height: 16),
                  _buildCurrencyCard(),
                  const SizedBox(height: 16),
                  _buildSettingsSection(context),
                ]),
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _buildCurrencyCard() {
    final copper = _currency?['copper'] as int? ?? 0;
    final silver = _currency?['silver'] as int? ?? 0;
    final gold = _currency?['gold'] as int? ?? 0;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('货币余额',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildCurrencyItem(
                  Icons.circle, '$copper', t('common.copper'), const Color(0xFFCD7F32)),
                _buildCurrencyItem(
                  Icons.circle, '$silver', t('common.silver'), Colors.grey),
                _buildCurrencyItem(
                  Icons.circle, '$gold', t('common.gold'), const Color(0xFFFFB300)),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCurrencyItem(IconData icon, String value, String label, Color color) {
    return Column(
      children: [
        Icon(icon, color: color, size: 20),
        const SizedBox(height: 4),
        Text(value, style: TextStyle(
          fontSize: 20, fontWeight: FontWeight.bold, color: color)),
        const SizedBox(height: 2),
        Text(label, style: TextStyle(fontSize: 12, color: Colors.grey.shade600)),
      ],
    );
  }

  Widget _buildProfileCard(BuildContext context, UserModel? user) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Row(
          children: [
            CircleAvatar(
              radius: 32,
              backgroundColor:
                  Theme.of(context).primaryColor.withValues(alpha:0.1),
              backgroundImage: user?.avatar != null && user!.avatar!.isNotEmpty
                  ? NetworkImage(user.avatar!)
                  : null,
              child: user?.avatar == null || user!.avatar!.isEmpty
                  ? Icon(Icons.person,
                      size: 32, color: Theme.of(context).primaryColor)
                  : null,
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    user?.nickname ?? t('common.cultivator'),
                    style: const TextStyle(
                        fontSize: 18, fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    user?.phone ?? '',
                    style: TextStyle(
                        fontSize: 14, color: Colors.grey.shade600),
                  ),
                ],
              ),
            ),
            IconButton(
              icon: const Icon(Icons.chevron_right),
              onPressed: () => context.push('/settings'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSettingsSection(BuildContext context) {
    return Card(
      child: Column(
        children: [
          _buildSettingItem(Icons.chat_bubble, '消息', () {
            context.push('/chat');
          }),
          const Divider(height: 1),
          _buildSettingItem(Icons.notifications, t('notification.title'), () {
            context.push('/notification');
          }),
          const Divider(height: 1),
          _buildSettingItem(Icons.emoji_events, t('achievement.title'), () {
            context.push('/achievement');
          }),
          const Divider(height: 1),
          _buildSettingItem(Icons.settings, t('settings.title'), () {
            context.push('/settings');
          }),
          const Divider(height: 1),
          _buildSettingItem(Icons.help_outline, tf('home.help_feedback', {'feedback': t('home.feedback')}), () {
            _showFeedbackDialog(context);
          }),
          const Divider(height: 1),
          _buildSettingItem(Icons.info_outline, t('settings.about'), () {
            showAboutDialog(
              context: context,
              applicationName: '修仙养生录',
              applicationVersion: '1.0.0',
              applicationIcon: Icon(
                Icons.self_improvement,
                size: 48,
                color: Theme.of(context).primaryColor,
              ),
              children: [
                Text('${t('health.steps')}化${t('common.qi')}，修行成仙道'),
                SizedBox(height: 12),
                Text('一款将${t('health.exercise')}健康与修仙养成结合的创新应用，通过记录日常${t('health.exercise')}数据，转化为修仙世界中的${t('common.qi')}，助您在修仙之路上不断突破。'),
              ],
            );
          }),
          const Divider(height: 1),
          _buildSettingItem(
            Icons.logout,
            t('home.logout_title'),
            () => _showLogoutDialog(context),
            isDestructive: true,
          ),
        ],
      ),
    );
  }

  Widget _buildSettingItem(
    IconData icon,
    String title,
    VoidCallback onTap, {
    bool isDestructive = false,
  }) {
    return ListTile(
      leading:
          Icon(icon, color: isDestructive ? Colors.red : null),
      title: Text(title,
          style:
              TextStyle(color: isDestructive ? Colors.red : null)),
      trailing: const Icon(Icons.chevron_right),
      onTap: onTap,
    );
  }

  void _showFeedbackDialog(BuildContext context) {
    final controller = TextEditingController();

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(tf('home.help_feedback', {'feedback': t('home.feedback')})),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(t('home.feedback_content')),
            const SizedBox(height: 16),
            TextField(
              controller: controller,
              maxLines: 4,
              decoration:  InputDecoration(
                hintText: tf('home.feedback_hint', {'feedback': t('home.feedback')}),
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(t('common.cancel')),
          ),
          ElevatedButton(
            onPressed: () async {
              final content = controller.text.trim();
              if (content.isEmpty) {
                AppSnackbar.warning(
                  context,
                  tf('home.feedback_empty_warning', {'feedback': t('home.feedback')}),
                );
                return;
              }
              Navigator.pop(ctx);
              try {
                context.read<HomeBloc>().add(SubmitFeedback(content: content));
                if (mounted) {
                  AppSnackbar.success(
                    context,
                    tf('home.feedback_success', {'feedback': t('home.feedback'), 'submit': t('common.submit')}),
                  );
                }
              } catch (e) {
                if (mounted) {
                  AppSnackbar.error(
                    context,
                    tf('home.feedback_error', {'submit': t('common.submit'), 'retry': t('common.retry')}),
                  );
                }
              }
            },
            child: Text(t('common.submit')),
          ),
        ],
      ),
    );
  }

  void _showLogoutDialog(BuildContext context) {
    final authBloc = context.read<AuthBloc>();
    AppDialog.confirm(
      context,
      title: t('home.logout_title'),
      message: t('home.logout_confirm_text'),
      confirmLabel: t('common.confirm'),
      cancelLabel: t('common.cancel'),
      isDestructive: true,
    ).then((ok) {
      if (ok == true) authBloc.add(const Logout());
    });
  }
}
