import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../data/services/achievement_api_service.dart';

class AchievementPage extends StatefulWidget {
  const AchievementPage({super.key});

  @override
  State<AchievementPage> createState() => _AchievementPageState();
}

class _AchievementPageState extends State<AchievementPage> {
  final _achievementService = GetIt.I<AchievementApiService>();
  List<UserAchievement> _achievements = [];
  bool _isLoading = true;
  int _unlockedCount = 0;

  @override
  void initState() {
    super.initState();
    _loadAchievements();
  }

  String _buildRewardText(ClaimRewardResult result) {
    final parts = <String>[];
    if (result.copperReward > 0) parts.add('${result.copperReward}铜钱');
    if (result.silverReward > 0) parts.add('${result.silverReward}银两');
    if (result.goldReward > 0) parts.add('${result.goldReward}金锭');
    if (result.qiReward > 0) parts.add('${result.qiReward}真气');
    return '领取成功！+${parts.join(" ")}';
  }

  Future<void> _loadAchievements() async {
    setState(() => _isLoading = true);
    try {
      final achievements = await _achievementService.getMyAchievements();
      if (!mounted) return;
      setState(() {
        _achievements = achievements;
        _unlockedCount = achievements.where((a) => a.unlocked).length;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _isLoading = false);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('加载成就失败，请重试'), backgroundColor: Colors.red),
      );
    }
  }

  Future<void> _claimReward(UserAchievement achievement) async {
    try {
      final result = await _achievementService.claimReward(achievement.achievementId);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(_buildRewardText(result)),
          backgroundColor: Colors.green,
        ),
      );
      _loadAchievements();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('领取奖励失败，请重试'), backgroundColor: Colors.red),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('成就')),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _loadAchievements,
              child: CustomScrollView(
                slivers: [
                  SliverToBoxAdapter(child: _buildSummaryCard()),
                  const SliverToBoxAdapter(child: SizedBox(height: 16)),
                  SliverList(
                    delegate: SliverChildBuilderDelegate(
                      (context, index) => _buildAchievementCard(_achievements[index]),
                      childCount: _achievements.length,
                    ),
                  ),
                ],
              ),
            ),
    );
  }

  Widget _buildSummaryCard() {
    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [AppTheme.realmColor, AppTheme.realmColor.withValues(alpha:0.7)],
        ),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          Column(
            children: [
              Text('$_unlockedCount', style: const TextStyle(fontSize: 32, fontWeight: FontWeight.bold, color: Colors.white)),
              const Text('已解锁', style: TextStyle(color: Colors.white70, fontSize: 13)),
            ],
          ),
          Container(width: 1, height: 40, color: Colors.white24),
          Column(
            children: [
              Text('${_achievements.length}', style: const TextStyle(fontSize: 32, fontWeight: FontWeight.bold, color: Colors.white)),
              const Text('总成就', style: TextStyle(color: Colors.white70, fontSize: 13)),
            ],
          ),
          Container(width: 1, height: 40, color: Colors.white24),
          Column(
            children: [
              Text('${_achievements.where((a) => a.unlocked && !a.claimed).length}', style: const TextStyle(fontSize: 32, fontWeight: FontWeight.bold, color: Colors.white)),
              const Text('待领取', style: TextStyle(color: Colors.white70, fontSize: 13)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildAchievementCard(UserAchievement ach) {
    final iconMap = {
      'directions_walk': Icons.directions_walk,
      'directions_run': Icons.directions_run,
      'rocket_launch': Icons.rocket_launch,
      'auto_awesome': Icons.auto_awesome,
      'wb_sunny': Icons.wb_sunny,
      'flight': Icons.flight,
      'emoji_events': Icons.emoji_events,
      'diamond': Icons.diamond,
    };
    final icon = iconMap[ach.icon] ?? Icons.emoji_events;

    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: (ach.unlocked ? AppTheme.trueQiColor : Colors.grey).withValues(alpha:0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, color: ach.unlocked ? AppTheme.trueQiColor : Colors.grey, size: 28),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    ach.name,
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                      color: ach.unlocked ? null : Colors.grey,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    ach.description ?? '',
                    style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
                  ),
                  if (!ach.unlocked) ...[
                    const SizedBox(height: 8),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: ach.progressPercent,
                        backgroundColor: Colors.grey.shade200,
                        valueColor: const AlwaysStoppedAnimation(AppTheme.realmColor),
                        minHeight: 6,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${ach.progress}/${ach.targetValue}',
                      style: TextStyle(fontSize: 11, color: Colors.grey.shade500),
                    ),
                  ],
                ],
              ),
            ),
            if (ach.unlocked && !ach.claimed)
              ElevatedButton(
                onPressed: () => _claimReward(ach),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.trueQiColor,
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  minimumSize: const Size(60, 32),
                ),
                child: const Text('领取', style: TextStyle(fontSize: 12)),
              )
            else if (ach.unlocked && ach.claimed)
              const Icon(Icons.check_circle, color: AppTheme.successColor, size: 24),
          ],
        ),
      ),
    );
  }
}
