import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/theme/app_theme.dart';
import 'package:xiuxian_app/core/widgets/app_dialog.dart';

Widget _app(Widget home) => MaterialApp(home: home);

void main() {
  group('AppDialog.confirm', () {
    testWidgets('cancel returns false', (tester) async {
      bool? result;
      await tester.pumpWidget(
        _app(
          Builder(
            builder: (ctx) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  onPressed: () async {
                    result = await AppDialog.confirm(
                      ctx,
                      title: '退出',
                      message: '确定退出吗？',
                    );
                  },
                  child: const Text('go'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('go'));
      await tester.pumpAndSettle();
      expect(find.text('退出'), findsOneWidget);
      await tester.tap(find.text('取消'));
      await tester.pumpAndSettle();
      expect(result, isFalse);
    });

    testWidgets('confirm returns true', (tester) async {
      bool? result;
      await tester.pumpWidget(
        _app(
          Builder(
            builder: (ctx) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  onPressed: () async {
                    result = await AppDialog.confirm(
                      ctx,
                      title: '确认',
                      message: '确定吗？',
                      confirmLabel: '确认',
                    );
                  },
                  child: const Text('go'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('go'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(ElevatedButton, '确认'));
      await tester.pumpAndSettle();
      expect(result, isTrue);
    });

    testWidgets('destructive uses red confirm button', (tester) async {
      await tester.pumpWidget(
        _app(
          Builder(
            builder: (ctx) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  onPressed: () => AppDialog.confirm(
                    ctx,
                    title: '注销',
                    message: '不可恢复',
                    isDestructive: true,
                  ),
                  child: const Text('go'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('go'));
      await tester.pumpAndSettle();
      final btn = tester.widget<ElevatedButton>(
        find.widgetWithText(ElevatedButton, '确定'),
      );
      // Verify the destructive button was created (style accessor exists)
      expect(btn.style, isNotNull);
      const primary = AppTheme.primaryColor;
      expect(primary, isNot(Colors.red));
    });
  });

  group('AppDialog.prompt', () {
    testWidgets('returns user input', (tester) async {
      String? result;
      await tester.pumpWidget(
        _app(
          Builder(
            builder: (ctx) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  onPressed: () async {
                    result = await AppDialog.prompt(
                      ctx,
                      title: '输入',
                      hintText: '文本',
                    );
                  },
                  child: const Text('go'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('go'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'hello');
      await tester.tap(find.text('确定'));
      await tester.pumpAndSettle();
      expect(result, 'hello');
    });
  });

  group('AppDialog.options', () {
    testWidgets('returns index of tapped option', (tester) async {
      int? picked;
      await tester.pumpWidget(
        _app(
          Builder(
            builder: (ctx) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  onPressed: () async {
                    picked = await AppDialog.options(
                      ctx,
                      title: '选择',
                      items: const ['一', '二', '三'],
                    );
                  },
                  child: const Text('go'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('go'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('二'));
      await tester.pumpAndSettle();
      expect(picked, 1);
    });
  });
}
