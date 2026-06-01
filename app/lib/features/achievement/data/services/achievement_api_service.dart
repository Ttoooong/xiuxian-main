import '../../../../core/network/api_client.dart';

class AchievementApiService {
  final ApiClient _apiClient;

  AchievementApiService(this._apiClient);

  Future<List<Achievement>> getAllAchievements() async {
    final response = await _apiClient.get('/tasks/achievements');
    final list = response.data['data'] as List;
    return list.map((e) => Achievement.fromJson(e)).toList();
  }

  Future<List<UserAchievement>> getMyAchievements() async {
    final response = await _apiClient.get('/tasks/achievements/mine');
    final list = response.data['data'] as List;
    return list.map((e) => UserAchievement.fromJson(e)).toList();
  }

  Future<ClaimRewardResult> claimReward(String achievementId) async {
    final response = await _apiClient.post('/tasks/achievements/$achievementId/claim');
    final data = response.data['data'] as Map<String, dynamic>;
    return ClaimRewardResult.fromJson(data);
  }

  Future<void> syncProgress({int? steps, int? sleepHours, int? exerciseDuration, int? realmLevel}) async {
    await _apiClient.post('/tasks/sync-progress', data: {
      if (steps != null) 'steps': steps,
      if (sleepHours != null) 'sleep_hours': sleepHours,
      if (exerciseDuration != null) 'exercise_duration': exerciseDuration,
      if (realmLevel != null) 'realm_level': realmLevel,
    });
  }
}

class Achievement {
  final String id;
  final String name;
  final String? description;
  final String? icon;
  final String targetType;
  final int targetValue;
  final int rewardCopper;
  final int rewardSilver;
  final int rewardGold;
  final int rewardQi;

  Achievement({
    required this.id,
    required this.name,
    this.description,
    this.icon,
    required this.targetType,
    required this.targetValue,
    this.rewardCopper = 0,
    this.rewardSilver = 0,
    this.rewardGold = 0,
    this.rewardQi = 0,
  });

  factory Achievement.fromJson(Map<String, dynamic> json) => Achievement(
    id: json['id'] as String,
    name: json['name'] as String,
    description: json['description'] as String?,
    icon: json['icon'] as String?,
    targetType: json['target_type'] as String,
    targetValue: json['target_value'] as int,
    rewardCopper: json['reward_copper'] as int? ?? 0,
    rewardSilver: json['reward_silver'] as int? ?? 0,
    rewardGold: json['reward_gold'] as int? ?? 0,
    rewardQi: json['reward_qi'] as int? ?? 0,
  );
}

class UserAchievement {
  final String achievementId;
  final String name;
  final String? description;
  final String? icon;
  final String targetType;
  final int targetValue;
  final int progress;
  final bool unlocked;
  final String? unlockedAt;
  final int rewardCopper;
  final int rewardSilver;
  final int rewardGold;
  final int rewardQi;
  final bool claimed;

  UserAchievement({
    required this.achievementId,
    required this.name,
    this.description,
    this.icon,
    required this.targetType,
    required this.targetValue,
    required this.progress,
    required this.unlocked,
    this.unlockedAt,
    this.rewardCopper = 0,
    this.rewardSilver = 0,
    this.rewardGold = 0,
    this.rewardQi = 0,
    required this.claimed,
  });

  double get progressPercent => targetValue > 0 ? (progress / targetValue).clamp(0.0, 1.0) : 0.0;

  factory UserAchievement.fromJson(Map<String, dynamic> json) => UserAchievement(
    achievementId: json['achievement_id'] as String,
    name: json['name'] as String,
    description: json['description'] as String?,
    icon: json['icon'] as String?,
    targetType: json['target_type'] as String,
    targetValue: json['target_value'] as int,
    progress: (json['progress'] as num).toInt(),
    unlocked: (json['unlocked'] as num?) == 1,
    unlockedAt: json['unlocked_at'] as String?,
    rewardCopper: json['reward_copper'] as int? ?? 0,
    rewardSilver: json['reward_silver'] as int? ?? 0,
    rewardGold: json['reward_gold'] as int? ?? 0,
    rewardQi: json['reward_qi'] as int? ?? 0,
    claimed: json['claimed_at'] != null,
  );
}

class ClaimRewardResult {
  final int copperReward;
  final int silverReward;
  final int goldReward;
  final int qiReward;

  ClaimRewardResult({
    this.copperReward = 0,
    this.silverReward = 0,
    this.goldReward = 0,
    this.qiReward = 0,
  });

  factory ClaimRewardResult.fromJson(Map<String, dynamic> json) => ClaimRewardResult(
    copperReward: json['copper_reward'] as int? ?? json['reward_copper'] as int? ?? 0,
    silverReward: json['silver_reward'] as int? ?? json['reward_silver'] as int? ?? 0,
    goldReward: json['gold_reward'] as int? ?? json['reward_gold'] as int? ?? 0,
    qiReward: json['qi_reward'] as int? ?? json['reward_qi'] as int? ?? 0,
  );
}
