/// 天劫模型
class HeavenTrial {
  final String id;
  final String name;
  final String description;
  final String type;
  final String difficulty;
  final int realmRequired;
  final int requiredExerciseMinutes;
  final int baseRewardCopper;
  final int baseRewardSilver;
  final int baseRewardQi;
  final String status;
  final String trialName;
  final String trialType;
  final int currentHp;
  final int maxHp;
  final int currentRound;
  final int totalRounds;
  final int currentPower;
  final int attackBonus;
  final int defenseBonus;

  HeavenTrial({
    required this.id,
    this.name = '',
    this.description = '',
    this.type = 'thunder',
    this.difficulty = 'normal',
    this.realmRequired = 1,
    this.requiredExerciseMinutes = 0,
    this.baseRewardCopper = 0,
    this.baseRewardSilver = 0,
    this.baseRewardQi = 0,
    this.status = 'pending',
    this.trialName = '',
    this.trialType = 'thunder',
    this.currentHp = 0,
    this.maxHp = 0,
    this.currentRound = 0,
    this.totalRounds = 0,
    this.currentPower = 0,
    this.attackBonus = 0,
    this.defenseBonus = 0,
  });

  factory HeavenTrial.fromJson(Map<String, dynamic> json) {
    return HeavenTrial(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      type: json['type'] as String? ?? 'thunder',
      difficulty: json['difficulty'] as String? ?? 'normal',
      realmRequired: json['realm_required'] as int? ?? 1,
      requiredExerciseMinutes: json['required_exercise_minutes'] as int? ?? 0,
      baseRewardCopper: json['base_reward_copper'] as int? ?? 0,
      baseRewardSilver: json['base_reward_silver'] as int? ?? 0,
      baseRewardQi: json['base_reward_qi'] as int? ?? 0,
      status: json['status'] as String? ?? 'pending',
      trialName: json['trial_name'] as String? ?? '',
      trialType: json['trial_type'] as String? ?? 'thunder',
      currentHp: json['current_hp'] as int? ?? 0,
      maxHp: json['max_hp'] as int? ?? 0,
      currentRound: json['current_round'] as int? ?? 0,
      totalRounds: json['total_rounds'] as int? ?? 0,
      currentPower: json['current_power'] as int? ?? 0,
      attackBonus: json['attack_bonus'] as int? ?? 0,
      defenseBonus: json['defense_bonus'] as int? ?? 0,
    );
  }
}

/// 天劫行动结果
class TrialAction {
  final String action;
  final int damageTaken;
  final int damageDealt;
  final String? eventDescription;

  TrialAction({
    required this.action,
    this.damageTaken = 0,
    this.damageDealt = 0,
    this.eventDescription,
  });

  factory TrialAction.fromJson(Map<String, dynamic> json) {
    return TrialAction(
      action: json['action'] as String? ?? '',
      damageTaken: json['damage_taken'] as int? ?? 0,
      damageDealt: json['damage_dealt'] as int? ?? 0,
      eventDescription: json['event_description'] as String?,
    );
  }
}

/// 天劫结果
class TrialResult {
  final String status;
  final int? rewardCopper;
  final int? rewardSilver;
  final int? rewardQi;
  final String? rewardRealm;
  final Map<String, dynamic>? trial;
  final Map<String, dynamic>? event;
  final Map<String, dynamic>? rewards;

  TrialResult({
    required this.status,
    this.rewardCopper,
    this.rewardSilver,
    this.rewardQi,
    this.rewardRealm,
    this.trial,
    this.event,
    this.rewards,
  });

  factory TrialResult.fromJson(Map<String, dynamic> json) {
    return TrialResult(
      status: json['status'] as String? ?? '',
      rewardCopper: json['reward_copper'] as int?,
      rewardSilver: json['reward_silver'] as int?,
      rewardQi: json['reward_qi'] as int?,
      rewardRealm: json['reward_realm'] as String?,
      trial: json['trial'] as Map<String, dynamic>?,
      event: json['event'] as Map<String, dynamic>?,
      rewards: json['rewards'] as Map<String, dynamic>?,
    );
  }
}

/// 天劫历史记录
class TrialHistory {
  final String id;
  final String trialName;
  final String trialType;
  final String difficulty;
  final String status;
  final int? rewardCopper;
  final int? rewardSilver;
  final int? rewardQi;

  TrialHistory({
    required this.id,
    this.trialName = '',
    this.trialType = '',
    this.difficulty = '',
    this.status = 'pending',
    this.rewardCopper,
    this.rewardSilver,
    this.rewardQi,
  });

  factory TrialHistory.fromJson(Map<String, dynamic> json) {
    return TrialHistory(
      id: json['id'] as String? ?? '',
      trialName: json['trial_name'] as String? ?? '',
      trialType: json['trial_type'] as String? ?? '',
      difficulty: json['difficulty'] as String? ?? '',
      status: json['status'] as String? ?? 'pending',
      rewardCopper: json['reward_copper'] as int?,
      rewardSilver: json['reward_silver'] as int?,
      rewardQi: json['reward_qi'] as int?,
    );
  }
}

/// 天劫统计
class TrialStats {
  final int total;
  final int success;
  final int failed;
  final double rate;

  TrialStats({
    required this.total,
    required this.success,
    required this.failed,
    required this.rate,
  });

  factory TrialStats.fromJson(Map<String, dynamic> json) {
    return TrialStats(
      total: json['total'] as int? ?? 0,
      success: json['success'] as int? ?? 0,
      failed: json['failed'] as int? ?? 0,
      rate: (json['rate'] as num?)?.toDouble() ?? 0,
    );
  }
}
