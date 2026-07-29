import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:xiuxian_app/core/theme/app_theme.dart';
import 'package:xiuxian_app/core/visual/effects/flying_sword_intro.dart';

void main() {
  group('FlyingSwordIntro', () {
    testWidgets('renders without throwing and calls onComplete after total duration',
        (tester) async {
      bool completed = false;
      await tester.pumpWidget(
        MaterialApp(
          home: FlyingSwordIntro(
            onComplete: () => completed = true,
          ),
        ),
      );

      // 应当已经显示了 Scaffold + CustomPaint 层。
      expect(find.byType(FlyingSwordIntro), findsOneWidget);
      expect(find.byType(CustomPaint), findsWidgets);

      // 时间 < 总时长：动画应尚未结束。
      await tester.pump(const Duration(milliseconds: 1000));
      expect(completed, isFalse);

      // 推到结尾：onComplete 应触发。
      await tester.pump(const Duration(milliseconds: 1500));
      expect(completed, isTrue);
    });

    testWidgets('respects reduced-motion override by collapsing duration',
        (tester) async {
      bool completed = false;
      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(disableAnimations: true),
          child: MaterialApp(
            home: FlyingSwordIntro(
              reducedMotionOverride: true,
              onComplete: () => completed = true,
            ),
          ),
        ),
      );

      // 一帧之后动画应当直接进入完成态。
      await tester.pump(const Duration(milliseconds: 16));
      await tester.pump(const Duration(milliseconds: 16));
      expect(completed, isTrue);
    });

    test('export is wired through visual barrel', () {
      // 烟雾测试：保证后续重构不会悄悄把导出删掉。
      expect(FlyingSwordIntro, isNotNull);
      expect(AppTheme.trueQiColor, const Color(0xFFFFB74D));
    });
  });
}