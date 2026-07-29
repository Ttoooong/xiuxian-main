import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/features/auth/data/models/user_model.dart';
import 'package:xiuxian_app/features/realm/data/services/realm_api_service.dart';
import 'package:xiuxian_app/features/realm/presentation/bloc/realm_state.dart';
import 'package:xiuxian_app/features/realm/presentation/pages/realm_page.dart';

void main() {
  RealmModel realm(int level, String name) => RealmModel(
        id: level,
        name: name,
        level: level,
        multiplier: 1.0 + level * 0.1,
        requiredTrueQi: level * 100,
        description: null,
      );

  BreakthroughStatus statusWith({required int from, required int to}) {
    return BreakthroughStatus(
      canBreakthrough: true,
      reason: null,
      currentRealm: realm(from, 'tier_$from'),
      targetRealm: realm(to, 'tier_$to'),
    );
  }

  group('computeBreakthroughEffect', () {
    test('returns null for RealmLoaded (not a breakthrough state)', () {
      final state = RealmLoaded(
        status: statusWith(from: 1, to: 2),
        allRealms: const [],
      );
      expect(computeBreakthroughEffect(state), isNull);
    });

    test('returns null when previousData.status is null', () {
      final state = BreakthroughStarted(
        result: StartBreakthroughResult(success: true, message: 'ok'),
        previousData: const RealmLoaded(),
      );
      expect(computeBreakthroughEffect(state), isNull);
    });

    test('BreakthroughStarted (no newRealm in result) uses targetRealm', () {
      final state = BreakthroughStarted(
        result: StartBreakthroughResult(success: true, message: 'ok'),
        previousData: RealmLoaded(status: statusWith(from: 1, to: 2)),
      );
      final effect = computeBreakthroughEffect(state);
      expect(effect, isNotNull);
      expect(effect!.from, 'tier_1');
      expect(effect.to, 'tier_2');
      expect(effect.tier, 2);
    });

    test('BreakthroughCompleted prefers result.newRealm when present', () {
      final state = BreakthroughCompleted(
        result: CompleteBreakthroughResult(
          success: true,
          message: '突破成功',
          newRealm: realm(3, '元婴'),
        ),
        previousData: RealmLoaded(status: statusWith(from: 2, to: 3)),
      );
      final effect = computeBreakthroughEffect(state);
      expect(effect, isNotNull);
      expect(effect!.from, 'tier_2');
      expect(effect.to, '元婴'); // from newRealm, not targetRealm.name
      expect(effect.tier, 3);
    });

    test('BreakthroughCompleted falls back to targetRealm if newRealm null',
        () {
      final state = BreakthroughCompleted(
        result: CompleteBreakthroughResult(
          success: true,
          message: 'ok',
          // newRealm intentionally null
        ),
        previousData: RealmLoaded(status: statusWith(from: 2, to: 3)),
      );
      final effect = computeBreakthroughEffect(state);
      expect(effect, isNotNull);
      expect(effect!.to, 'tier_3');
      expect(effect.tier, 3);
    });

    test('returns null when target == current (defensive guard)', () {
      final state = BreakthroughStarted(
        result: StartBreakthroughResult(success: true, message: 'ok'),
        previousData: RealmLoaded(status: statusWith(from: 3, to: 3)),
      );
      expect(computeBreakthroughEffect(state), isNull);
    });
  });
}
