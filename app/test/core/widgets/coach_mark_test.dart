import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/widgets/coach_mark.dart';

void main() {
  Widget wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

  group('CoachMarkStep', () {
    test('default constructor uses sensible defaults', () {
      final key = GlobalKey();
      final step = CoachMarkStep(
        targetKey: key,
        title: '提示',
        description: '这是说明',
      );
      expect(step.preferredPosition, 'auto');
      expect(step.textAlign, TextAlign.start);
      expect(step.targetKey, key);
    });
  });

  group('CoachHint', () {
    testWidgets('renders text and icon', (tester) async {
      await tester.pumpWidget(
        wrap(const CoachHint(text: '小提示')),
      );
      expect(find.text('小提示'), findsOneWidget);
      expect(find.byIcon(Icons.tips_and_updates), findsOneWidget);
    });

    testWidgets('custom icon overrides default', (tester) async {
      await tester.pumpWidget(
        wrap(
          const CoachHint(text: '提示', icon: Icons.info_outline),
        ),
      );
      expect(find.byIcon(Icons.info_outline), findsOneWidget);
    });
  });

  group('showCoachMarks', () {
    testWidgets('empty step list is a no-op (does not push route)',
        (tester) async {
      await tester.pumpWidget(
        wrap(
          Builder(
            builder: (ctx) => ElevatedButton(
              onPressed: () => showCoachMarks(ctx, steps: const []),
              child: const Text('go'),
            ),
          ),
        ),
      );
      // Simply ensure it doesn't crash
      await tester.tap(find.text('go'));
      await tester.pump();
      expect(find.text('go'), findsOneWidget);
    });

    testWidgets('with steps renders tooltip with title + progress',
        (tester) async {
      final key = GlobalKey();
      await tester.pumpWidget(
        wrap(
          SizedBox(
            key: key,
            width: 100,
            height: 50,
            child: const Text('target'),
          ),
        ),
      );
      // Open the overlay from the same widget tree
      final ctx = tester.element(find.text('target'));
      unawaited(
        showCoachMarks(
          ctx,
          steps: [
            CoachMarkStep(
              targetKey: key,
              title: '欢迎',
              description: '点我开始',
            ),
          ],
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      // Tooltip should now be present
      expect(find.text('欢迎'), findsOneWidget);
      expect(find.text('点我开始'), findsOneWidget);
      expect(find.text('1/1'), findsOneWidget);
      expect(find.text('完成'), findsOneWidget);
    });
  });
}

// Lightweight local helper so we don't import dart:async in tests
void unawaited(Future<void> _) {}
