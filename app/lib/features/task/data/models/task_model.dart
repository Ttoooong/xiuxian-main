/// 任务奖励
class TaskReward {
  final int copper;
  final int silver;
  final int gold;
  final int qi;
  final int stones;

  TaskReward({
    this.copper = 0,
    this.silver = 0,
    this.gold = 0,
    this.qi = 0,
    this.stones = 0,
  });

  factory TaskReward.fromJson(Map<String, dynamic> json) {
    return TaskReward(
      copper: json['reward_copper'] as int? ?? json['copper'] as int? ?? 0,
      silver: json['reward_silver'] as int? ?? json['silver'] as int? ?? 0,
      gold: json['reward_gold'] as int? ?? json['gold'] as int? ?? 0,
      qi: json['reward_qi'] as int? ?? json['qi'] as int? ?? 0,
      stones: json['reward_stones'] as int? ?? json['stones'] as int? ?? 0,
    );
  }

  String get description {
    final parts = <String>[];
    if (copper > 0) parts.add('$copper铜钱');
    if (silver > 0) parts.add('$silver银两');
    if (gold > 0) parts.add('$gold金锭');
    if (qi > 0) parts.add('$qi真气');
    return parts.join(' ');
  }

  bool get hasReward => copper > 0 || silver > 0 || gold > 0 || qi > 0;
}

/// 每日/每周任务模型
class GameTask {
  final String id;
  final String name;
  final String description;
  final String type;
  final String category;
  final int progress;
  final int targetValue;
  final int completed;
  final int claimed;
  final int requiredRealm;
  final TaskReward reward;

  GameTask({
    required this.id,
    this.name = '',
    this.description = '',
    this.type = '',
    this.category = 'daily',
    this.progress = 0,
    this.targetValue = 1,
    this.completed = 0,
    this.claimed = 0,
    this.requiredRealm = 0,
    TaskReward? reward,
  }) : reward = reward ?? TaskReward();

  factory GameTask.fromJson(Map<String, dynamic> json) {
    return GameTask(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      type: json['type'] as String? ?? '',
      category: json['category'] as String? ?? 'daily',
      progress: json['progress'] as int? ?? 0,
      targetValue: json['target_value'] as int? ?? 1,
      completed: json['completed'] as int? ?? 0,
      claimed: json['claimed'] as int? ?? 0,
      requiredRealm: json['required_realm'] as int? ?? 0,
      reward: TaskReward.fromJson(json),
    );
  }

  double get progressPercent => targetValue > 0 ? progress / targetValue : 0.0;
  bool get isCompleted => completed == 1;
  bool get isClaimed => claimed == 1;
  bool get canClaim => isCompleted && !isClaimed;
  bool get isDaily => category == 'daily';
  bool get isWeekly => category == 'weekly';
  bool get isMonthly => category == 'monthly';
}

/// 成就模型
class UserAchievement {
  final String id;
  final String achievementId;
  final String name;
  final String description;
  final String? icon;
  final String targetType;
  final int progress;
  final int targetValue;
  final int unlocked;
  final bool claimed;
  final TaskReward reward;
  final int rewardVipDays;

  UserAchievement({
    required this.id,
    required this.achievementId,
    this.name = '',
    this.description = '',
    this.icon,
    this.targetType = '',
    this.progress = 0,
    this.targetValue = 1,
    this.unlocked = 0,
    this.claimed = false,
    TaskReward? reward,
    this.rewardVipDays = 0,
  }) : reward = reward ?? TaskReward();

  factory UserAchievement.fromJson(Map<String, dynamic> json) {
    return UserAchievement(
      id: json['id'] as String? ?? '',
      achievementId: json['achievement_id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      icon: json['icon'] as String?,
      targetType: json['target_type'] as String? ?? '',
      progress: json['progress'] as int? ?? 0,
      targetValue: json['target_value'] as int? ?? 1,
      unlocked: json['unlocked'] as int? ?? 0,
      claimed: json['claimed_at'] != null,
      reward: TaskReward.fromJson(json),
      rewardVipDays: json['reward_vip_days'] as int? ?? 0,
    );
  }

  double get progressPercent => targetValue > 0 ? progress / targetValue : 0.0;
  bool get isUnlocked => unlocked == 1;
  bool get canClaim => isUnlocked && !claimed;
}
