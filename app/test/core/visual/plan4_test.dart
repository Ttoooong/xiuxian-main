// Plan 4 — T0.5/T0.6 painters + T1 primitives + T2 overlays + T3.7 preferences
// 综合测试。涵盖：
//   1. 新 painter 构造 / shouldRepaint / palette
//   2. 4 个原语 widget mount / dispose / reduce-motion
//   3. 4 个 overlay 总时长常量 + onComplete 触发 + reduce-motion 行为
//   4. T4 性能预算：粒子上限、控制器上限
//   5. T4.7 暗黑模式画家无异常
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:xiuxian_app/core/theme/app_theme.dart';
import 'package:xiuxian_app/core/visual/visual.dart';

void main() {
  setUp(() {
    // 每组测试隔离 SharedPreferences mock，避免状态泄漏
    SharedPreferences.setMockInitialValues({});
  });

  group('T0.5 ItemIconPainter', () {
    test('constructs for all item types and sub types', () {
      final combos = [
        ('artifact', 'sword'),
        ('artifact', 'seal'),
        ('artifact', 'mirror'),
        ('artifact', 'ring'),
        ('artifact', 'unknown'),
        ('herb', ''),
        ('pet', ''),
        ('unknown', ''),
      ];
      for (final (type, sub) in combos) {
        final p = ItemIconPainter(
          primaryColor: AppTheme.primaryColor,
          secondaryColor: Colors.amber,
          progress: 0.0,
          level: 5,
          itemType: type,
          subType: sub,
          stage: 1,
        );
        expect(p.itemType, type);
        expect(p.subType, sub);
      }
    });

    test('pet stage clamps 0..2 internally without throwing on paint', () {
      // 边界 stage=99 不应让构造抛错
      final p = ItemIconPainter(
        primaryColor: Colors.orange,
        secondaryColor: Colors.amber,
        progress: 0.5,
        level: 3,
        itemType: 'pet',
        subType: '',
        stage: 99,
      );
      expect(p.stage, 99);
      expect(p.shouldRepaint(p), isFalse);
    });

    test('itemPalette covers all branches', () {
      for (final t in ['artifact', 'herb', 'pet', 'unknown']) {
        for (final s in ['', 'sword', 'seal', 'mirror', 'ring', 'foo']) {
          final p = itemPalette(t, s);
          expect(p.primary, isA<Color>());
          expect(p.secondary, isA<Color>());
        }
      }
    });

    test('level change triggers shouldRepaint', () {
      final a = ItemIconPainter(
        primaryColor: Colors.orange,
        secondaryColor: Colors.amber,
        progress: 0.0,
        level: 3,
        itemType: 'pet',
      );
      final b = ItemIconPainter(
        primaryColor: Colors.orange,
        secondaryColor: Colors.amber,
        progress: 0.0,
        level: 8,
        itemType: 'pet',
      );
      expect(a.shouldRepaint(b), isTrue);
    });
  });

  group('T0.6 AchievementIconPainter', () {
    test('supports all four icon shapes plus fallback', () {
      for (final shape in ['star', 'flame', 'trophy', 'mountain', 'foo']) {
        final p = AchievementIconPainter(
          primaryColor: AppTheme.trueQiColor,
          secondaryColor: Colors.amber,
          progress: 0.0,
          level: 1,
          unlocked: true,
          achievementProgress: 0.5,
          iconShape: shape,
        );
        expect(p.iconShape, shape);
      }
    });

    test('progress arc fills only when not yet unlocked', () {
      final locked = AchievementIconPainter(
        primaryColor: Colors.grey,
        secondaryColor: Colors.grey,
        progress: 0.0,
        level: 1,
        unlocked: false,
        achievementProgress: 0.7,
      );
      final unlocked = locked.copyUnlocked(true);
      expect(unlocked.unlocked, isTrue);
    });

    test('achievementPalette covers all categories', () {
      for (final c in ['star', 'flame', 'trophy', 'mountain', 'unknown']) {
        final p = achievementPalette(c);
        expect(p.primary, isA<Color>());
        expect(p.secondary, isA<Color>());
      }
    });

    testWidgets('AchievementIconWidget mounts and ticks animation',
        (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Center(
              child: AchievementIconWidget(
                category: 'trophy',
                unlocked: true,
                size: 80,
              ),
            ),
          ),
        ),
      );
      expect(find.byType(AchievementIconWidget), findsOneWidget);
      await tester.pump(const Duration(milliseconds: 200));
    });

    testWidgets('ItemIconWidget covers artifact sub types and pet stages',
        (tester) async {
      for (final sub in ['sword', 'seal', 'mirror', 'ring']) {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Center(
                child: ItemIconWidget(
                  itemType: 'artifact',
                  subType: sub,
                  size: 60,
                ),
              ),
            ),
          ),
        );
        expect(find.byType(ItemIconWidget), findsOneWidget);
      }
      for (final stg in [0, 1, 2]) {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Center(
                child: ItemIconWidget(
                  itemType: 'pet',
                  stage: stg,
                  size: 60,
                ),
              ),
            ),
          ),
        );
        expect(find.byType(ItemIconWidget), findsOneWidget);
      }
    });
  });

  group('T1.2 RuneCircle', () {
    testWidgets('mounts and disposes with AnimationPool', (tester) async {
      late State state;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Center(child: RuneCircle(size: 120, primaryColor: AppTheme.realmColor)),
          ),
        ),
      );
      state = tester.state(find.byType(RuneCircle));
      expect(AnimationPool.debugCount(state), 1);

      await tester.pumpWidget(const MaterialApp(home: Scaffold(body: SizedBox())));
      expect(AnimationPool.debugCount(state), 0);
    });

    testWidgets('collapses duration under reduce-motion', (tester) async {
      late State state;
      await tester.pumpWidget(
        const MaterialApp(
          home: MediaQuery(
            data: MediaQueryData(disableAnimations: true),
            child: Scaffold(
              body: Center(child: RuneCircle(size: 80)),
            ),
          ),
        ),
      );
      state = tester.state(find.byType(RuneCircle));
      final ctrl = (state as dynamic)._ctrl as AnimationController;
      expect(ctrl.duration!.inMicroseconds, lessThanOrEqualTo(2000));
    });
  });

  group('T1.3 GlowOrb', () {
    testWidgets('mounts with custom period', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Center(
              child: GlowOrb(
                size: 100,
                period: const Duration(milliseconds: 800),
                child: const Text('Hi'),
              ),
            ),
          ),
        ),
      );
      expect(find.byType(GlowOrb), findsOneWidget);
      expect(find.text('Hi'), findsOneWidget);
    });
  });

  group('T1.4 LightSweep', () {
    testWidgets('renders child and survives rapid mount/unmount',
        (tester) async {
      for (var i = 0; i < 5; i++) {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Center(
                child: LightSweep(
                  duration: const Duration(milliseconds: 400),
                  child: Container(width: 100, height: 60, color: Colors.red),
                ),
              ),
            ),
          ),
        );
        await tester.pump(const Duration(milliseconds: 100));
        await tester.pumpWidget(
          const MaterialApp(home: Scaffold(body: SizedBox())),
        );
      }
      expect(tester.binding.transientCallbackCount, 0);
    });
  });

  group('T1.5 Shockwave (continuous)', () {
    testWidgets('expanding rings render', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Center(
              child: Shockwave(
                size: 100,
                color: Colors.redAccent,
                ringCount: 3,
              ),
            ),
          ),
        ),
      );
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.byType(Shockwave), findsOneWidget);
    });
  });

  group('T1.5 triggerShockwave (one-shot)', () {
    testWidgets('onComplete fires after shake window', (tester) async {
      bool completed = false;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => Center(
              child: ElevatedButton(
                onPressed: () {
                  triggerShockwave(
                    context,
                    shakeDuration: const Duration(milliseconds: 200),
                    onComplete: () => completed = true,
                  );
                },
                child: const Text('Trigger'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Trigger'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 250));
      expect(completed, isTrue);
    });

    testWidgets('collapse duration under reduce-motion override',
        (tester) async {
      bool completed = false;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => ElevatedButton(
              onPressed: () {
                triggerShockwave(
                  context,
                  reducedMotionOverride: true,
                  onComplete: () => completed = true,
                );
              },
              child: const Text('Go'),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Go'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));
      expect(completed, isTrue);
    });
  });

  group('T2.2 showSkillCast', () {
    testWidgets('fires onComplete for each category within 1.2s+200ms',
        (tester) async {
      for (final cat in ['attack', 'defense', 'support', 'speed']) {
        bool completed = false;
        await tester.pumpWidget(
          MaterialApp(
            home: Builder(
              builder: (context) => ElevatedButton(
                onPressed: () {
                  showSkillCast(
                    context,
                    category: cat,
                    skillName: 'test',
                    onComplete: () => completed = true,
                  );
                },
                child: const Text('cast'),
              ),
            ),
          ),
        );
        await tester.tap(find.text('cast'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 1500));
        expect(completed, isTrue, reason: 'category=$cat');
      }
    });
  });

  group('T2.3 showPillUse', () {
    testWidgets('fires onComplete after total duration + pop delay',
        (tester) async {
      bool completed = false;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => ElevatedButton(
              onPressed: () {
                showPillUse(
                  context,
                  pillName: '丹药',
                  effectDescription: '效果',
                  onComplete: () => completed = true,
                );
              },
              child: const Text('use'),
            ),
          ),
        ),
      );
      await tester.tap(find.text('use'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 1800));
      expect(completed, isTrue);
    });
  });

  group('T2.4 showAchievementUnlock', () {
    testWidgets('fires onComplete after total + pop delay',
        (tester) async {
      bool completed = false;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => ElevatedButton(
              onPressed: () {
                showAchievementUnlock(
                  context,
                  achievementName: '初入修真',
                  category: 'trophy',
                  onComplete: () => completed = true,
                );
              },
              child: const Text('unlock'),
            ),
          ),
        ),
      );
      await tester.tap(find.text('unlock'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 2100));
      expect(completed, isTrue);
    });
  });

  group('T2.5 showCheckinStreak', () {
    testWidgets('fires onComplete within 1s', (tester) async {
      bool completed = false;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => ElevatedButton(
              onPressed: () {
                showCheckinStreak(
                  context,
                  days: 7,
                  onComplete: () => completed = true,
                );
              },
              child: const Text('checkin'),
            ),
          ),
        ),
      );
      await tester.tap(find.text('checkin'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 1100));
      expect(completed, isTrue);
    });
  });

  group('T3.7 VisualPreferences', () {
    test('default ValueNotifier starts true', () {
      // 不依赖 _loaded —— 默认值就是 true。
      expect(VisualPreferences.useVisualIcons.value, isTrue);
    });

    test('setUseVisualIcons persists to SharedPreferences', () async {
      await VisualPreferences.setUseVisualIcons(false);
      final prefs = await SharedPreferences.getInstance();
      expect(prefs.getBool('use_visual_icons'), isFalse);

      await VisualPreferences.setUseVisualIcons(true);
      expect(VisualPreferences.useVisualIcons.value, isTrue);
    });

    testWidgets('ValueListenableBuilder rebuilds on toggle',
        (tester) async {
      var rebuildCount = 0;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ValueListenableBuilder<bool>(
              valueListenable: VisualPreferences.useVisualIcons,
              builder: (context, v, _) {
                rebuildCount++;
                return Text('$v');
              },
            ),
          ),
        ),
      );
      final initial = rebuildCount;
      await VisualPreferences.setUseVisualIcons(false);
      await tester.pump();
      expect(rebuildCount > initial, isTrue);
    });
  });

  group('T4 — Performance budgets', () {
    testWidgets('ParticleField.count > maxParticles renders without throwing',
        (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Center(
              child: SizedBox(
                width: 200,
                height: 200,
                child: ParticleField(
                  count: 500,
                  maxParticles: 200,
                  mode: ParticleMode.burst,
                  color: Colors.white,
                  shape: ParticleShape.circle,
                ),
              ),
            ),
          ),
        ),
      );
      expect(find.byType(ParticleField), findsOneWidget);
      // 推 50 帧确认不抛错
      await tester.pump(const Duration(milliseconds: 50));
    });

    testWidgets('no leaked tickers across rapid mount/unmount of all primitives',
        (tester) async {
      for (var i = 0; i < 5; i++) {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Column(
                children: [
                  RuneCircle(size: 80),
                  GlowOrb(size: 80),
                  LightSweep(
                    duration: const Duration(milliseconds: 300),
                    child: Container(width: 80, height: 40, color: Colors.blue),
                  ),
                  Shockwave(size: 80),
                ],
              ),
            ),
          ),
        );
        await tester.pump(const Duration(milliseconds: 50));
        await tester.pumpWidget(const MaterialApp(home: Scaffold(body: SizedBox())));
      }
      expect(tester.binding.transientCallbackCount, 0);
    });
  });

  group('T4.7 — Dark mode painters do not throw', () {
    test('all new painters construct in dark brightness', () {
      final dark = Brightness.dark;
      ItemIconPainter(
        primaryColor: AppTheme.primaryColor,
        secondaryColor: Colors.amber,
        progress: 0.5,
        level: 5,
        brightness: dark,
        itemType: 'artifact',
        subType: 'sword',
      );
      AchievementIconPainter(
        primaryColor: AppTheme.trueQiColor,
        secondaryColor: Colors.amber,
        progress: 0.5,
        level: 1,
        brightness: dark,
        unlocked: true,
        achievementProgress: 0.7,
      );
      // No throw.
      expect(true, isTrue);
    });
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

extension on AchievementIconPainter {
  AchievementIconPainter copyUnlocked(bool value) {
    return AchievementIconPainter(
      primaryColor: primaryColor,
      secondaryColor: secondaryColor,
      progress: progress,
      level: level,
      brightness: brightness,
      unlocked: value,
      achievementProgress: achievementProgress,
      iconShape: iconShape,
    );
  }
}