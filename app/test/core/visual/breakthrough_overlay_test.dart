import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/visual/visual.dart';

void main() {
  group('RealmEmblemWidget', () {
    testWidgets('renders without throwing for tier 1..8', (tester) async {
      for (final tier in [1, 2, 3, 4, 5, 6, 7, 8]) {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Center(child: RealmEmblemWidget(tier: tier, size: 64)),
            ),
          ),
        );
        expect(find.byType(RealmEmblemWidget), findsOneWidget);
        // Drive animation a frame.
        await tester.pump(const Duration(milliseconds: 100));
      }
    });

    testWidgets('clamps tier to 1..8 internally', (tester) async {
      // tier=0 should not throw.
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Center(child: RealmEmblemWidget(tier: 0, size: 64)),
          ),
        ),
      );
      expect(tester.takeException(), isNull);

      // tier=99 should also not throw.
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Center(child: RealmEmblemWidget(tier: 99, size: 64)),
          ),
        ),
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('disposes AnimationController on widget removal',
        (tester) async {
      late State state;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Center(child: RealmEmblemWidget(tier: 3, size: 64)),
          ),
        ),
      );
      state = tester.state(find.byType(RealmEmblemWidget));
      expect(AnimationPool.debugCount(state), 1);

      // Replace with empty widget — pool should clean up.
      await tester.pumpWidget(
        const MaterialApp(home: Scaffold(body: SizedBox())),
      );
      expect(AnimationPool.debugCount(state), 0);
    });
  });

  group('PillIconWidget', () {
    testWidgets('renders all 5 effect types', (tester) async {
      const types = [
        'qi_double',
        'exercise_bonus',
        'sleep_bonus',
        'breakthrough_ease',
        'tribulation_reduce',
      ];
      for (final t in types) {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Center(child: PillIconWidget(effectType: t, size: 60)),
            ),
          ),
        );
        expect(find.byType(PillIconWidget), findsOneWidget);
      }
    });
  });

  group('SkillIconWidget', () {
    testWidgets('renders all 4 categories at multiple levels', (tester) async {
      const categories = ['attack', 'defense', 'support', 'speed'];
      for (final c in categories) {
        for (final lvl in [1, 5, 10]) {
          await tester.pumpWidget(
            MaterialApp(
              home: Scaffold(
                body: Center(
                  child: SkillIconWidget(category: c, level: lvl, size: 48),
                ),
              ),
            ),
          );
          expect(find.byType(SkillIconWidget), findsOneWidget);
        }
      }
    });
  });

  group('AnimationPool', () {
    testWidgets('safe under rapid mount/unmount cycles', (tester) async {
      for (var i = 0; i < 10; i++) {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Center(child: SkillIconWidget(category: 'attack', size: 48)),
            ),
          ),
        );
        await tester.pumpWidget(
          const MaterialApp(home: Scaffold(body: SizedBox())),
        );
      }
      // No pending tickers should remain after teardown.
      expect(tester.binding.transientCallbackCount, 0);
    });
  });

  group('Reduced motion', () {
    testWidgets('controller duration collapses to ~1ms when set',
        (tester) async {
      late State state;
      await tester.pumpWidget(
        const MaterialApp(
          home: MediaQuery(
            data: MediaQueryData(disableAnimations: true),
            child: Scaffold(
              body: Center(child: SkillIconWidget(category: 'attack', size: 48)),
            ),
          ),
        ),
      );
      state = tester.state(find.byType(SkillIconWidget));
      // Single frame should drive controller to value 1.0.
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 2));
      // Controller should have completed (or be effectively at the end).
      final controller = (state as dynamic)._controller as AnimationController;
      expect(controller.duration!.inMicroseconds, lessThanOrEqualTo(2000));
    });
  });
}
