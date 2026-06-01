import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/config/game_config_service.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../../../auth/presentation/bloc/auth_state.dart';
import '../../../auth/data/models/user_model.dart';
import '../../../health/data/services/auto_sync_service.dart';
import '../../../realm/data/services/realm_api_service.dart';
import '../../../realm/presentation/pages/realm_page.dart';
import '../../../pill/presentation/pages/pill_page.dart';
import '../../../health/presentation/pages/health_sync_page.dart';
import '../../../trueqi/presentation/pages/true_qi_log_page.dart';
import '../../../rank/presentation/pages/rank_page.dart';
import '../../../sect/presentation/pages/sect_page.dart';
import '../../../skill/presentation/pages/skill_page.dart';
import '../../../settings/presentation/pages/settings_page.dart';
import '../../../achievement/presentation/pages/achievement_page.dart';
import '../../../notification/presentation/pages/notification_page.dart';
import '../../../chat/presentation/pages/chat_page.dart';
import '../../../task/presentation/pages/task_page.dart';
import '../../../heaven_trial/presentation/pages/heaven_trial_page.dart';
import '../../../friend/presentation/pages/friend_page.dart';
import '../../../item/presentation/pages/items_screen.dart';
import '../../../item/data/services/item_api_service.dart';
import '../../../item/data/models/item_model.dart';
import '../../../../core/network/api_client.dart';
import '../bloc/home_bloc.dart';
import '../bloc/home_event.dart';
import '../bloc/home_state.dart';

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
    _autoSyncSub = getIt<AutoSyncService>().onSyncResult.listen((result) {
      if (!mounted) return;
      if (result.success && result.steps > 0) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('今日运动数据已自动同步（${result.steps}步，+${result.earnedQi}真气）'),
            backgroundColor: Colors.green,
            duration: const Duration(seconds: 3),
          ),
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
            children: const [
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
      items: const [
        BottomNavigationBarItem(
          icon: Icon(Icons.self_improvement),
          label: '修炼',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.auto_awesome),
          label: '境界',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.person),
          label: '我的',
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
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.error_outline, size: 64, color: Colors.grey),
                const SizedBox(height: 16),
                Text(homeState.message, style: const TextStyle(color: Colors.grey)),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => context.read<HomeBloc>().add(LoadHomeData()),
                  child: const Text('重试'),
                ),
              ],
            ),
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
            Theme.of(context).primaryColor.withOpacity(0.8),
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
                    backgroundColor: Colors.white.withOpacity(0.2),
                    child: const Icon(Icons.person, color: Colors.white),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.nickname ?? '修仙者',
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
                            color: Colors.white.withOpacity(0.9),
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
                    onPressed: () {
                      Navigator.push(
                          context,
                          MaterialPageRoute(
                              builder: (_) => const NotificationPage()));
                    },
                  ),
                ],
              ),
              const Spacer(),
              Center(
                child: Column(
                  children: [
                    const Text(
                      '今日真气',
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
                      '境界加成 ${(user?.realm?.multiplier ?? 1.0).toStringAsFixed(1)}x',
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
                    color: AppTheme.trueQiColor.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Icon(Icons.bolt, color: AppTheme.trueQiColor),
                ),
                const SizedBox(width: 12),
                const Text('真气概览',
                    style:
                        TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
              ],
            ),
            const SizedBox(height: 20),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildStatItem(
                    '累计真气', '${user?.trueQi ?? 0}', AppTheme.trueQiColor),
                Container(
                    width: 1, height: 40, color: Colors.grey.shade300),
                _buildStatItem(
                    '总步数', '${user?.totalSteps ?? 0}', AppTheme.stepsColor),
                Container(
                    width: 1, height: 40, color: Colors.grey.shade300),
                _buildStatItem('修炼天数', '${((user?.totalSteps ?? 0) / 10000).ceil()}', AppTheme.realmColor),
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
                        color: AppTheme.stepsColor.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child:
                          Icon(Icons.directions_walk, color: AppTheme.stepsColor),
                    ),
                    const SizedBox(width: 12),
                    const Text('今日步数',
                        style: TextStyle(
                            fontSize: 16, fontWeight: FontWeight.w600)),
                  ],
                ),
                TextButton(
                  onPressed: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(
                          builder: (_) => const HealthSyncPage()),
                    );
                  },
                  child: const Text('同步'),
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
                    AlwaysStoppedAnimation<Color>(AppTheme.stepsColor),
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
            const Text('快捷功能',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildActionButton(Icons.history, '真气流水',
                    AppTheme.trueQiColor, () {
                  Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const TrueQiLogPage()));
                }),
                _buildActionButton(Icons.health_and_safety, '健康同步',
                    AppTheme.stepsColor, () {
                  Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const HealthSyncPage()));
                }),
                _buildActionButton(
                    Icons.leaderboard, '仙榜排名', AppTheme.realmColor, () {
                  Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const RankPage()));
                }),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildActionButton(Icons.group, '宗门', AppTheme.sectColor, () {
                  Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const SectPage()));
                }),
                _buildActionButton(
                    Icons.fitness_center, '功法', AppTheme.realmColor, () {
                  Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const SkillPage()));
                }),
                _buildActionButton(
                    Icons.medication, '灵丹', AppTheme.trueQiColor, () {
                  Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const PillPage()));
                }),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildActionButton(
                    Icons.emoji_events, '成就', AppTheme.trueQiColor, () {
                  Navigator.push(
                      context,
                      MaterialPageRoute(
                          builder: (_) => const AchievementPage()));
                }),
                _buildActionButton(Icons.chat, '消息', AppTheme.sectColor, () {
                  Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const ChatListPage()));
                }),
                _buildActionButton(
                    Icons.notifications, '通知', AppTheme.realmColor, () {
                  Navigator.push(
                      context,
                      MaterialPageRoute(
                          builder: (_) => const NotificationPage()));
                }),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildActionButton(Icons.assignment, '任务', Colors.teal, () {
                  Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const TaskPage()));
                }),
                _buildActionButton(
                    Icons.flash_on, '天劫', Colors.deepPurple, () {
                  Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const HeavenTrialPage()));
                }),
                _buildActionButton(Icons.people, '好友', Colors.pink, () {
                  Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const FriendPage()));
                }),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildActionButton(Icons.inventory_2, '物品', Colors.indigo, () {
                  Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const ItemsScreen()));
                }),
                _buildActionButton(
                    Icons.card_giftcard, '签到', Colors.amber, () {
                  _showCheckinDialog(context);
                }),
                const SizedBox(width: 56), // 占位保持对齐
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildActionButton(
      IconData icon, String label, Color color, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Column(
        children: [
          Container(
            width: 56,
            height: 56,
            decoration: BoxDecoration(
              color: color.withOpacity(0.1),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Icon(icon, color: color),
          ),
          const SizedBox(height: 8),
          Text(label, style: const TextStyle(fontSize: 12)),
        ],
      ),
    );
  }

  void _showCheckinDialog(BuildContext context) async {
    final itemApi = GetIt.I<ItemApiService>();

    // 先查询签到状态
    Map<String, dynamic>? status;
    try {
      status = await itemApi.getCheckinStatus();
    } catch (_) {}

    final alreadyCheckedIn = status?['checked_in'] as bool? ?? false;

    if (!context.mounted) return;

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('每日签到'),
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
              alreadyCheckedIn ? '今日已签到' : '签到可获得铜钱奖励',
              style: const TextStyle(fontSize: 16),
            ),
            if (status != null) ...[
              const SizedBox(height: 8),
              Text('连续签到: ${status['streak'] ?? 0} 天',
                  style: TextStyle(color: Colors.grey.shade600)),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('关闭'),
          ),
          if (!alreadyCheckedIn)
            ElevatedButton(
              onPressed: () async {
                Navigator.pop(ctx);
                try {
                  final result = await itemApi.checkin();
                  if (context.mounted) {
                    final reward = result['reward'] ?? 0;
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text('签到成功！获得 $reward 铜钱'),
                        backgroundColor: Colors.green,
                      ),
                    );
                  }
                } catch (e) {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('签到失败: $e'), backgroundColor: Colors.red),
                    );
                  }
                }
              },
              child: const Text('签到'),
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
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.error_outline, size: 64, color: Colors.grey),
                const SizedBox(height: 16),
                Text(homeState.message, style: const TextStyle(color: Colors.grey)),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => context.read<HomeBloc>().add(LoadHomeData()),
                  child: const Text('重试'),
                ),
              ],
            ),
          );
        }

        final user = homeState is HomeLoaded ? homeState.user : null;
        final realm = homeState is HomeLoaded ? homeState.realm : null;
        final breakthroughStatus =
            homeState is HomeLoaded ? homeState.breakthroughStatus : null;

        return CustomScrollView(
          slivers: [
            SliverAppBar(
              title: const Text('境界'),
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
                      onPressed: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute(
                              builder: (_) => const RealmPage()),
                        );
                      },
                      icon: const Icon(Icons.arrow_forward),
                      label: const Text('查看完整境界与突破'),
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
                    AppTheme.realmColor.withOpacity(0.7),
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
              '境界倍率 ${(realm?.multiplier ?? 1.0).toStringAsFixed(1)}x',
              style: TextStyle(fontSize: 14, color: Colors.grey.shade600),
            ),
            const SizedBox(height: 24),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildInfoItem('下一境界', nextRealmName),
                Container(
                    width: 1, height: 30, color: Colors.grey.shade300),
                _buildInfoItem('需要真气', requiredQi),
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
                const Text('突破任务',
                    style:
                        TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                if (progress != null)
                  Text(
                    '总进度 ${(progress.overall * 100).toInt()}%',
                    style: TextStyle(
                        fontSize: 12,
                        color: AppTheme.realmColor,
                        fontWeight: FontWeight.w500),
                  ),
              ],
            ),
            const SizedBox(height: 16),
            if (progress != null) ...[
              _buildProgressTaskItem(
                '步数',
                '${progress.steps.current}/${progress.steps.required}',
                progress.steps.percent,
              ),
              _buildProgressTaskItem(
                '跑步',
                '${progress.running.current}/${progress.running.required}',
                progress.running.percent,
              ),
              _buildProgressTaskItem(
                '骑行',
                '${progress.cycling.current}/${progress.cycling.required}',
                progress.cycling.percent,
              ),
              _buildProgressTaskItem(
                '运动',
                '${progress.exercise.current}/${progress.exercise.required}',
                progress.exercise.percent,
              ),
            ] else ...[
              _buildTaskItem('步数', '加载中...', false),
              _buildTaskItem('跑步', '加载中...', false),
              _buildTaskItem('骑行', '加载中...', false),
              _buildTaskItem('运动', '加载中...', false),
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
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<HomeBloc, HomeState>(
      builder: (context, homeState) {
        if (homeState is HomeError) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.error_outline, size: 64, color: Colors.grey),
                const SizedBox(height: 16),
                Text(homeState.message, style: const TextStyle(color: Colors.grey)),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => context.read<HomeBloc>().add(LoadHomeData()),
                  child: const Text('重试'),
                ),
              ],
            ),
          );
        }

        final user = homeState is HomeLoaded ? homeState.user : null;

        return CustomScrollView(
          slivers: [
            SliverAppBar(
              title: const Text('我的'),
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
            const Text('货币余额',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildCurrencyItem(
                  Icons.circle, '$copper', '铜钱', const Color(0xFFCD7F32)),
                _buildCurrencyItem(
                  Icons.circle, '$silver', '银两', Colors.grey),
                _buildCurrencyItem(
                  Icons.circle, '$gold', '金锭', const Color(0xFFFFB300)),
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
                  Theme.of(context).primaryColor.withOpacity(0.1),
              child: Icon(Icons.person,
                  size: 32, color: Theme.of(context).primaryColor),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    user?.nickname ?? '修仙者',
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
              onPressed: () {
                Navigator.push(context,
                    MaterialPageRoute(builder: (_) => const SettingsPage()));
              },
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
            Navigator.push(context,
                MaterialPageRoute(builder: (_) => const ChatListPage()));
          }),
          const Divider(height: 1),
          _buildSettingItem(Icons.notifications, '通知', () {
            Navigator.push(
                context,
                MaterialPageRoute(
                    builder: (_) => const NotificationPage()));
          }),
          const Divider(height: 1),
          _buildSettingItem(Icons.emoji_events, '成就', () {
            Navigator.push(
                context,
                MaterialPageRoute(
                    builder: (_) => const AchievementPage()));
          }),
          const Divider(height: 1),
          _buildSettingItem(Icons.settings, '设置', () {
            Navigator.push(context,
                MaterialPageRoute(builder: (_) => const SettingsPage()));
          }),
          const Divider(height: 1),
          _buildSettingItem(Icons.help_outline, '帮助与反馈', () {
            _showFeedbackDialog(context);
          }),
          const Divider(height: 1),
          _buildSettingItem(Icons.info_outline, '关于', () {
            showAboutDialog(
              context: context,
              applicationName: '修仙养生录',
              applicationVersion: '1.0.0',
              applicationIcon: Icon(
                Icons.self_improvement,
                size: 48,
                color: Theme.of(context).primaryColor,
              ),
              children: const [
                Text('步数化真气，修行成仙道'),
                SizedBox(height: 12),
                Text('一款将运动健康与修仙养成结合的创新应用，通过记录日常运动数据，转化为修仙世界中的真气，助您在修仙之路上不断突破。'),
              ],
            );
          }),
          const Divider(height: 1),
          _buildSettingItem(
            Icons.logout,
            '退出登录',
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
        title: const Text('帮助与反馈'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('如有问题或建议，请在下方留言：'),
            const SizedBox(height: 16),
            TextField(
              controller: controller,
              maxLines: 4,
              decoration: const InputDecoration(
                hintText: '请输入您的反馈内容...',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('取消'),
          ),
          ElevatedButton(
            onPressed: () async {
              final content = controller.text.trim();
              if (content.isEmpty) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('请输入反馈内容')),
                );
                return;
              }
              Navigator.pop(ctx);
              try {
                await GetIt.I<ApiClient>().post('/feedback', data: {
                  'content': content,
                  'type': 'suggestion',
                });
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('反馈已提交，感谢您的建议！'), backgroundColor: Colors.green),
                  );
                }
              } catch (e) {
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text('提交失败: $e'), backgroundColor: Colors.red),
                  );
                }
              }
            },
            child: const Text('提交'),
          ),
        ],
      ),
    );
  }

  void _showLogoutDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('退出登录'),
        content: const Text('确定要退出登录吗？'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('取消'),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              context.read<AuthBloc>().add(const Logout());
            },
            child:
                const Text('确定', style: TextStyle(color: Colors.red)),
          ),
        ],
      ),
    );
  }
}
