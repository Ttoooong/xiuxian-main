import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/features/achievement/data/models/user_achievement.dart';

void main() {
  group('UserAchievement.fromJson', () {
    test('handles achievement API response with bool unlocked', () {
      final json = {
        'id': 'rec-1',
        'achievement_id': 'first_steps',
        'name': 'First Steps',
        'description': 'Take your first step',
        'icon': 'directions_walk',
        'target_type': 'daily_steps',
        'progress': 100,
        'target_value': 100,
        'unlocked': true,
        'unlocked_at': '2026-07-01T10:00:00Z',
        'reward_copper': 50,
        'reward_silver': 0,
        'reward_gold': 0,
        'reward_qi': 5,
        'reward_vip_days': 0,
      };
      final ach = UserAchievement.fromJson(json);

      expect(ach.achievementId, 'first_steps');
      expect(ach.isUnlocked, isTrue);
      expect(ach.canClaim, isTrue);
      expect(ach.claimed, isFalse);
      expect(ach.progressPercent, 1.0);
      expect(ach.rewardCopper, 50);
      expect(ach.reward.copper, 50);
    });

    test('handles int unlocked = 1', () {
      final json = {
        'achievement_id': 'level_2',
        'name': 'Level 2',
        'progress': 1,
        'target_value': 1,
        'unlocked': 1,
      };
      final ach = UserAchievement.fromJson(json);
      expect(ach.isUnlocked, isTrue);
    });

    test('handles claimed_at presence as claimed', () {
      final json = {
        'achievement_id': 'a',
        'name': 'A',
        'progress': 1,
        'target_value': 1,
        'unlocked': true,
        'claimed_at': '2026-07-01T10:00:00Z',
      };
      final ach = UserAchievement.fromJson(json);
      expect(ach.claimed, isTrue);
      expect(ach.canClaim, isFalse);
    });

    test('handles missing fields with defaults', () {
      final json = {'achievement_id': 'a'};
      final ach = UserAchievement.fromJson(json);
      expect(ach.name, '');
      expect(ach.description, '');
      expect(ach.progress, 0);
      expect(ach.targetValue, 1);
      expect(ach.isUnlocked, isFalse);
      expect(ach.canClaim, isFalse);
    });

    test('progressPercent clamps to [0,1]', () {
      final json = {
        'achievement_id': 'a',
        'progress': 999,
        'target_value': 100,
        'unlocked': true,
      };
      final ach = UserAchievement.fromJson(json);
      expect(ach.progressPercent, 1.0);
    });

    test('progressPercent handles targetValue=0', () {
      final json = {
        'achievement_id': 'a',
        'progress': 0,
        'target_value': 0,
      };
      final ach = UserAchievement.fromJson(json);
      expect(ach.progressPercent, 0.0);
    });
  });
}