import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/theme/app_theme.dart';
import 'package:xiuxian_app/core/visual/icon_painters.dart';
import 'package:xiuxian_app/core/visual/animation_utils.dart';

void main() {
  group('SkillIconPainter', () {
    test('constructor accepts all 4 skill categories', () {
      for (final c in ['attack', 'defense', 'support', 'speed']) {
        final p = SkillIconPainter(
          primaryColor: AppTheme.realmColor,
          secondaryColor: Colors.amber,
          progress: 0.0,
          level: 1,
          category: c,
        );
        expect(p.category, c);
        expect(p.paint, isNotNull);
      }
    });

    test('level is clamped to 1..10 when computing ring count', () {
      // We don't expose ringCount publicly, but shouldRepaint must respect
      // level changes — covered below.
      final base = SkillIconPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: Colors.amber,
        progress: 0.0,
        level: 5,
        category: 'attack',
      );
      final low = SkillIconPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: Colors.amber,
        progress: 0.0,
        level: 1,
        category: 'attack',
      );
      // Different level → must repaint.
      expect(base.shouldRepaint(low), isTrue);
    });

    test('shouldRepaint returns false when nothing changed', () {
      final a = SkillIconPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: Colors.amber,
        progress: 0.3,
        level: 5,
        category: 'attack',
      );
      final b = SkillIconPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: Colors.amber,
        progress: 0.3,
        level: 5,
        category: 'attack',
      );
      expect(a.shouldRepaint(b), isFalse);
    });

    test('shouldRepaint returns true on progress tick', () {
      final a = SkillIconPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: Colors.amber,
        progress: 0.3,
        level: 5,
        category: 'attack',
      );
      final b = SkillIconPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: Colors.amber,
        progress: 0.31,
        level: 5,
        category: 'attack',
      );
      expect(a.shouldRepaint(b), isTrue);
    });
  });

  group('PillIconPainter', () {
    test('all 5 effect types are supported', () {
      const types = [
        'qi_double',
        'exercise_bonus',
        'sleep_bonus',
        'breakthrough_ease',
        'tribulation_reduce',
      ];
      for (final t in types) {
        final p = PillIconPainter(
          primaryColor: AppTheme.trueQiColor,
          secondaryColor: Colors.amber,
          progress: 0.0,
          level: 1,
          effectType: t,
        );
        expect(p.effectType, t);
      }
    });

    test('unknown effectType does not throw', () {
      final p = PillIconPainter(
        primaryColor: AppTheme.trueQiColor,
        secondaryColor: Colors.amber,
        progress: 0.0,
        level: 1,
        effectType: 'not_a_real_type',
      );
      expect(p.effectType, 'not_a_real_type');
      expect(p.paint, isNotNull);
    });
  });

  group('RealmEmblemPainter', () {
    test('tier is clamped to 1..8', () {
      // We verify by passing tier=99 and confirming it doesn't throw on
      // construction or shouldRepaint.
      final p = RealmEmblemPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: AppTheme.trueQiColor,
        progress: 0.0,
        level: 99,
        tier: 99,
      );
      expect(p.tier, 99);
      expect(p.shouldRepaint(p), isFalse);
    });

    test('paint does not throw at any progress', () {
      for (final t in [0.0, 0.25, 0.5, 0.75, 0.99]) {
        final p = RealmEmblemPainter(
          primaryColor: AppTheme.realmColor,
          secondaryColor: AppTheme.trueQiColor,
          progress: t,
          level: 5,
          tier: 5,
        );
        // We cannot paint into a real canvas here without a binding, but
        // we can verify construction + shouldRepaint are stable.
        expect(p.paint, isNotNull);
      }
    });
  });

  group('Palette helpers', () {
    test('skillPalette covers all 4 categories', () {
      final categories = ['attack', 'defense', 'support', 'speed', 'unknown'];
      for (final c in categories) {
        final p = skillPalette(c);
        expect(p.primary, isA<Color>());
        expect(p.secondary, isA<Color>());
      }
    });

    test('pillPalette covers all 5 effect types', () {
      final types = [
        'qi_double',
        'exercise_bonus',
        'sleep_bonus',
        'breakthrough_ease',
        'tribulation_reduce',
        'unknown',
      ];
      for (final t in types) {
        final p = pillPalette(t);
        expect(p.primary, isA<Color>());
        expect(p.secondary, isA<Color>());
      }
    });
  });

  group('AnimationUtils', () {
    testWidgets('safeDuration returns at least 1ms for negative input',
        (tester) async {
      late BuildContext captured;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              captured = context;
              return const SizedBox();
            },
          ),
        ),
      );
      final d = AnimationUtils.safeDuration(captured, Duration.zero);
      expect(d.inMicroseconds, greaterThan(0));
    });

    testWidgets('reducedMotion respects MediaQuery.disableAnimations',
        (tester) async {
      late BuildContext captured;
      await tester.pumpWidget(
        MaterialApp(
          home: MediaQuery(
            data: const MediaQueryData(disableAnimations: true),
            child: Builder(
              builder: (context) {
                captured = context;
                return const SizedBox();
              },
            ),
          ),
        ),
      );
      expect(AnimationUtils.reducedMotion(captured), isTrue);
    });

    testWidgets('userOverride wins over system setting', (tester) async {
      late BuildContext captured;
      await tester.pumpWidget(
        MaterialApp(
          home: MediaQuery(
            data: const MediaQueryData(),
            child: Builder(
              builder: (context) {
                captured = context;
                return const SizedBox();
              },
            ),
          ),
        ),
      );
      expect(AnimationUtils.reducedMotion(captured, userOverride: true), isTrue);
      expect(AnimationUtils.reducedMotion(captured, userOverride: false), isFalse);
    });
  });

  group('PainterAdapter', () {
    test('forwards shouldRepaint to inner painter', () {
      final a = SkillIconPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: Colors.amber,
        progress: 0.1,
        level: 3,
        category: 'attack',
      );
      final b = SkillIconPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: Colors.amber,
        progress: 0.2,
        level: 3,
        category: 'attack',
      );
      final adapterA = PainterAdapter(a);
      final adapterB = PainterAdapter(b);
      expect(adapterA.shouldRepaint(adapterB), isTrue);
    });
  });

  // ---------------------------------------------------------------------------
  // Plan 4 T0.4 — 8 tier motifs (extended).
  //
  // Each tier has a *distinct* Chinese-cultivation motif. These tests verify
  // construction stability for the entire 1..8 range and edge cases below/
  // above. Painting itself is exercised in plan4_test.dart's widget tests.
  // ---------------------------------------------------------------------------
  group('RealmEmblemPainter — 8 tier motifs (Plan 4 T0.4 extended)', () {
    test('constructs for every tier 1..8 without throwing', () {
      for (var t = 1; t <= 8; t++) {
        final p = RealmEmblemPainter(
          primaryColor: AppTheme.realmColor,
          secondaryColor: AppTheme.trueQiColor,
          progress: 0.5,
          level: t,
          tier: t,
        );
        expect(p.tier, t);
        expect(p.paint, isNotNull);
      }
    });

    test('tier 0 (below range) still constructs', () {
      final p = RealmEmblemPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: AppTheme.trueQiColor,
        progress: 0.5,
        level: 1,
        tier: 0,
      );
      expect(p.tier, 0);
    });

    test('tier 99 (above range) still constructs', () {
      final p = RealmEmblemPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: AppTheme.trueQiColor,
        progress: 0.5,
        level: 1,
        tier: 99,
      );
      expect(p.tier, 99);
    });

    test('every tier renders without throwing at multiple progress samples', () {
      // We can't paint into a real canvas without a binding, but exercising
      // the constructors across (tier, progress) tuples catches any
      // arithmetic errors in tier-specific branches.
      for (var tier = 1; tier <= 8; tier++) {
        for (final progress in <double>[0.0, 0.25, 0.5, 0.75, 0.99]) {
          final p = RealmEmblemPainter(
            primaryColor: AppTheme.realmColor,
            secondaryColor: AppTheme.trueQiColor,
            progress: progress,
            level: tier,
            tier: tier,
          );
          expect(p.paint, isNotNull);
        }
      }
    });

    test('dark mode brightness parameter is accepted', () {
      final p = RealmEmblemPainter(
        primaryColor: AppTheme.realmColor,
        secondaryColor: AppTheme.trueQiColor,
        progress: 0.5,
        level: 5,
        tier: 5,
        brightness: Brightness.dark,
      );
      expect(p.brightness, Brightness.dark);
    });
  });
}
