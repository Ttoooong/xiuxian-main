import '../../../task/data/models/task_model.dart';
import 'package:equatable/equatable.dart';

/// Unified user achievement model.
///
/// Merges the two previously separate definitions from:
/// - [task_model.dart] (with `id`, `rewardVipDays`, nested `TaskReward`)
/// - [achievement_api_service.dart] (with `unlockedAt`, flat reward fields)
///
/// Fields are nullable where they may not appear in all API responses.
class UserAchievement extends Equatable {
  /// Local record ID (may be absent in achievement API responses).
  final String? id;

  /// Achievement definition ID.
  final String achievementId;

  final String name;
  final String description;
  final String? icon;
  final String targetType;
  final int progress;
  final int targetValue;
  final bool unlocked;
  final String? unlockedAt;

  // Flat reward fields (used by the achievement API)
  final int rewardCopper;
  final int rewardSilver;
  final int rewardGold;
  final int rewardQi;
  final int rewardVipDays;

  final bool claimed;
  final String? claimedAt;

  const UserAchievement({
    this.id,
    required this.achievementId,
    this.name = '',
    this.description = '',
    this.icon,
    this.targetType = '',
    this.progress = 0,
    this.targetValue = 1,
    this.unlocked = false,
    this.unlockedAt,
    this.rewardCopper = 0,
    this.rewardSilver = 0,
    this.rewardGold = 0,
    this.rewardQi = 0,
    this.rewardVipDays = 0,
    this.claimed = false,
    this.claimedAt,
  });

  bool get isUnlocked => unlocked;
  bool get canClaim => unlocked && !claimed;
  double get progressPercent =>
      targetValue > 0 ? (progress / targetValue).clamp(0.0, 1.0) : 0.0;
  TaskReward get reward => TaskReward(
        copper: rewardCopper,
        silver: rewardSilver,
        gold: rewardGold,
        qi: rewardQi,
      );

  factory UserAchievement.fromJson(Map<String, dynamic> json) {
    return UserAchievement(
      id: json['id'] as String?,
      achievementId: json['achievement_id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      icon: json['icon'] as String?,
      targetType: json['target_type'] as String? ?? '',
      progress: (json['progress'] as num?)?.toInt() ?? 0,
      targetValue: (json['target_value'] as num?)?.toInt() ?? 1,
      unlocked: json['unlocked'] == true || json['unlocked'] == 1,
      unlockedAt: json['unlocked_at'] as String?,
      rewardCopper: (json['reward_copper'] as num?)?.toInt() ?? 0,
      rewardSilver: (json['reward_silver'] as num?)?.toInt() ?? 0,
      rewardGold: (json['reward_gold'] as num?)?.toInt() ?? 0,
      rewardQi: (json['reward_qi'] as num?)?.toInt() ?? 0,
      rewardVipDays: (json['reward_vip_days'] as num?)?.toInt() ?? 0,
      claimed: json['claimed_at'] != null ||
          json['claimed'] == true ||
          json['claimed'] == 1,
      claimedAt: json['claimed_at'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'achievement_id': achievementId,
        'name': name,
        'description': description,
        'icon': icon,
        'target_type': targetType,
        'progress': progress,
        'target_value': targetValue,
        'unlocked': unlocked,
        'unlocked_at': unlockedAt,
        'reward_copper': rewardCopper,
        'reward_silver': rewardSilver,
        'reward_gold': rewardGold,
        'reward_qi': rewardQi,
        'reward_vip_days': rewardVipDays,
        'claimed': claimed,
        'claimed_at': claimedAt,
      };

  @override
  List<Object?> get props => [
        id,
        achievementId,
        name,
        description,
        icon,
        targetType,
        progress,
        targetValue,
        unlocked,
        unlockedAt,
        rewardCopper,
        rewardSilver,
        rewardGold,
        rewardQi,
        rewardVipDays,
        claimed,
        claimedAt,
      ];
}