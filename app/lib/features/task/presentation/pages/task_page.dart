import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/models/task_model.dart';
import '../../data/services/task_api_service.dart';

class TaskPage extends StatefulWidget {
  const TaskPage({super.key});

  @override
  State<TaskPage> createState() => _TaskPageState();
}

class _TaskPageState extends State<TaskPage> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final _taskApi = GetIt.instance<TaskApiService>();
  List<GameTask> _dailyTasks = [];
  List<GameTask> _weeklyTasks = [];
  List<GameTask> _monthlyTasks = [];
  List<UserAchievement> _achievements = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 4, vsync: this);
    _loadData();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() => _isLoading = true);
    try {
      final results = await Future.wait([
        _taskApi.getDailyTasks(),
        _taskApi.getWeeklyTasks(),
        _taskApi.getMonthlyTasks(),
        _taskApi.getUserAchievements(),
      ]);
      if (mounted) {
        setState(() {
          _dailyTasks = results[0] as List<GameTask>;
          _weeklyTasks = results[1] as List<GameTask>;
          _monthlyTasks = results[2] as List<GameTask>;
          _achievements = results[3] as List<UserAchievement>;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('任务与成就'),
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(text: '每日', icon: Icon(Icons.today)),
            Tab(text: '每周', icon: Icon(Icons.calendar_week)),
            Tab(text: '每月', icon: Icon(Icons.calendar_month)),
            Tab(text: '成就', icon: Icon(Icons.emoji_events)),
          ],
        ),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabController,
              children: [
                _buildTaskList(_dailyTasks, '今日暂无任务', AppTheme.primaryColor),
                _buildTaskList(_weeklyTasks, '本周暂无任务', Colors.indigo),
                _buildTaskList(_monthlyTasks, '本月暂无任务', Colors.teal),
                _buildAchievements(),
              ],
            ),
    );
  }

  Widget _buildTaskList(List<GameTask> tasks, String emptyText, Color accentColor) {
    if (tasks.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.assignment_outlined, size: 80, color: Colors.grey[400]),
            const SizedBox(height: 16),
            Text(emptyText, style: TextStyle(color: Colors.grey[600], fontSize: 16)),
          ],
        ),
      );
    }

    final completedCount = tasks.where((t) => t.isCompleted).length;
    final claimedCount = tasks.where((t) => t.isClaimed).length;

    return RefreshIndicator(
      onRefresh: _loadData,
      child: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(
            child: Container(
              margin: const EdgeInsets.fromLTRB(12, 12, 12, 0),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: accentColor.withValues(alpha:0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _buildSummaryItem('完成', '$completedCount/${tasks.length}', Icons.check_circle, Colors.green),
                  _buildSummaryItem('已领', '$claimedCount/${tasks.length}', Icons.card_giftcard, Colors.amber[700]!),
                ],
              ),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.all(12),
            sliver: SliverList(
              delegate: SliverChildBuilderDelegate(
                (context, index) => _buildTaskCard(tasks[index], accentColor),
                childCount: tasks.length,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSummaryItem(String label, String value, IconData icon, Color color) {
    return Column(
      children: [
        Icon(icon, color: color, size: 20),
        const SizedBox(height: 4),
        Text(value, style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16, color: color)),
        Text(label, style: TextStyle(color: Colors.grey[600], fontSize: 12)),
      ],
    );
  }

  Widget _buildTaskCard(GameTask task, Color accentColor) {
    final difficultyColor = _getDifficultyColor(task.requiredRealm);
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: (task.isCompleted ? Colors.green : accentColor).withValues(alpha:0.15),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(
                    _getTaskIcon(task.type),
                    color: task.isCompleted ? Colors.green : accentColor,
                    size: 22,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(task.name, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                          const SizedBox(width: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                            decoration: BoxDecoration(
                              color: difficultyColor.withValues(alpha:0.1),
                              borderRadius: BorderRadius.circular(3),
                            ),
                            child: Text(
                              _getDifficultyLabel(task.requiredRealm),
                              style: TextStyle(color: difficultyColor, fontSize: 9, fontWeight: FontWeight.bold),
                            ),
                          ),
                        ],
                      ),
                      Text(task.description, style: TextStyle(color: Colors.grey[600], fontSize: 12)),
                    ],
                  ),
                ),
                if (task.canClaim)
                  ElevatedButton(
                    onPressed: () => _claimReward(task),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.amber[700],
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                    ),
                    child: const Text('领取', style: TextStyle(fontSize: 13)),
                  )
                else if (task.isClaimed)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: Colors.grey[200],
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: const Text('已领取', style: TextStyle(color: Colors.grey, fontSize: 12)),
                  ),
              ],
            ),
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: task.progressPercent.clamp(0.0, 1.0),
                backgroundColor: Colors.grey[200],
                valueColor: AlwaysStoppedAnimation(
                  task.isCompleted ? Colors.green : accentColor,
                ),
                minHeight: 6,
              ),
            ),
            const SizedBox(height: 6),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('${task.progress}/${task.targetValue}', style: TextStyle(color: Colors.grey[500], fontSize: 11)),
                _buildRewardBadges(task.reward),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRewardBadges(TaskReward reward) {
    final items = <Widget>[];
    if (reward.copper > 0) items.add(_badge(Icons.circle, '${reward.copper}铜', const Color(0xFFCD7F32)));
    if (reward.silver > 0) items.add(_badge(Icons.circle, '${reward.silver}银', Colors.grey));
    if (reward.gold > 0) items.add(_badge(Icons.circle, '${reward.gold}金', Colors.amber[800]!));
    if (reward.qi > 0) items.add(_badge(Icons.local_fire_department, '${reward.qi}气', Colors.orange));
    return Row(children: items);
  }

  Widget _badge(IconData icon, String text, Color color) {
    return Padding(
      padding: const EdgeInsets.only(left: 8),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: color),
          const SizedBox(width: 2),
          Text(text, style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w500)),
        ],
      ),
    );
  }

  Widget _buildAchievements() {
    if (_achievements.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.emoji_events_outlined, size: 80, color: Colors.grey[400]),
            const SizedBox(height: 16),
            Text('暂无成就', style: TextStyle(color: Colors.grey[600], fontSize: 16)),
          ],
        ),
      );
    }

    final unlockedCount = _achievements.where((a) => a.isUnlocked).length;

    return RefreshIndicator(
      onRefresh: _loadData,
      child: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(
            child: Container(
              margin: const EdgeInsets.fromLTRB(12, 12, 12, 0),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.purple.withValues(alpha:0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.emoji_events, color: Colors.purple, size: 20),
                  const SizedBox(width: 8),
                  Text('已解锁 $unlockedCount/${_achievements.length}',
                      style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.purple)),
                ],
              ),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.all(12),
            sliver: SliverList(
              delegate: SliverChildBuilderDelegate(
                (context, index) => _buildAchievementCard(_achievements[index]),
                childCount: _achievements.length,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAchievementCard(UserAchievement ach) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Container(
              width: 52,
              height: 52,
              decoration: BoxDecoration(
                color: (ach.isUnlocked ? Colors.purple : Colors.grey).withValues(alpha:0.15),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(
                ach.isUnlocked ? (ach.icon != null ? _iconFromName(ach.icon!) : Icons.emoji_events) : Icons.lock,
                color: ach.isUnlocked ? Colors.purple : Colors.grey,
                size: 26,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(ach.name, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                  const SizedBox(height: 2),
                  Text(ach.description, style: TextStyle(color: Colors.grey[600], fontSize: 12)),
                  if (!ach.isUnlocked) ...[
                    const SizedBox(height: 6),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(3),
                      child: LinearProgressIndicator(
                        value: ach.progressPercent.clamp(0.0, 1.0),
                        backgroundColor: Colors.grey[200],
                        valueColor: const AlwaysStoppedAnimation(Colors.purple),
                        minHeight: 5,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text('${ach.progress}/${ach.targetValue}', style: TextStyle(color: Colors.grey[500], fontSize: 10)),
                  ],
                  if (ach.isUnlocked) ...[
                    const SizedBox(height: 4),
                    _buildRewardBadges(ach.reward),
                  ],
                ],
              ),
            ),
            if (ach.canClaim)
              ElevatedButton(
                onPressed: () => _claimAchievement(ach),
                style: ElevatedButton.styleFrom(backgroundColor: Colors.purple),
                child: const Text('领取', style: TextStyle(fontSize: 12)),
              ),
            if (ach.claimed)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(color: Colors.grey[200], borderRadius: BorderRadius.circular(12)),
                child: const Text('已领', style: TextStyle(color: Colors.grey, fontSize: 11)),
              ),
          ],
        ),
      ),
    );
  }

  IconData _iconFromName(String name) {
    const map = {
      'directions_walk': Icons.directions_walk,
      'directions_run': Icons.directions_run,
      'rocket_launch': Icons.rocket_launch,
      'auto_awesome': Icons.auto_awesome,
      'wb_sunny': Icons.wb_sunny,
      'flight': Icons.flight,
      'emoji_events': Icons.emoji_events,
      'diamond': Icons.diamond,
    };
    return map[name] ?? Icons.emoji_events;
  }

  IconData _getTaskIcon(String? type) {
    switch (type) {
      case 'daily_steps':
      case 'weekly_steps':
      case 'monthly_steps':
        return Icons.directions_walk;
      case 'daily_exercise':
      case 'weekly_exercise_days':
      case 'monthly_exercise_days':
        return Icons.fitness_center;
      case 'daily_sleep':
      case 'weekly_sleep_days':
      case 'monthly_sleep_days':
        return Icons.bedtime;
      case 'weekly_trials':
      case 'monthly_trials':
      case 'daily_trial':
        return Icons.bolt;
      case 'daily_checkin':
      case 'weekly_checkin':
      case 'monthly_checkin':
        return Icons.check_circle;
      case 'daily_buy':
        return Icons.shopping_cart;
      case 'breakthrough':
      case 'monthly_breakthrough':
        return Icons.auto_awesome;
      default:
        return Icons.assignment;
    }
  }

  Color _getDifficultyColor(int requiredRealm) {
    if (requiredRealm >= 3) return Colors.red;
    if (requiredRealm >= 1) return Colors.orange;
    return Colors.green;
  }

  String _getDifficultyLabel(int requiredRealm) {
    if (requiredRealm >= 3) return '仙';
    if (requiredRealm >= 1) return '灵';
    return '凡';
  }

  Future<void> _claimReward(GameTask task) async {
    try {
      final result = await _taskApi.claimTaskReward(task.id);
      if (result['code'] == 0 && mounted) {
        final reward = result['data']?['reward'];
        final msg = <String>[];
        if (reward?['copper'] > 0) msg.add('${reward['copper']}铜钱');
        if (reward?['silver'] > 0) msg.add('${reward['silver']}银两');
        if (reward?['gold'] > 0) msg.add('${reward['gold']}金锭');
        if (reward?['qi'] > 0) msg.add('${reward['qi']}真气');
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('领取成功！${msg.join(" ")}'), backgroundColor: Colors.green),
        );
        _loadData();
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(result['message'] ?? '领取失败'), backgroundColor: Colors.red),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('网络错误'), backgroundColor: Colors.red),
        );
      }
    }
  }

  Future<void> _claimAchievement(UserAchievement ach) async {
    try {
      final result = await _taskApi.claimAchievementReward(ach.achievementId);
      if (result['code'] == 0 && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('成就奖励已领取！'), backgroundColor: Colors.green),
        );
        _loadData();
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(result['message'] ?? '领取失败'), backgroundColor: Colors.red),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('网络错误'), backgroundColor: Colors.red),
        );
      }
    }
  }
}
