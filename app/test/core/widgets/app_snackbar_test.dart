import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/theme/app_theme.dart';
import 'package:xiuxian_app/core/widgets/app_snackbar.dart';

void main() {
  group('AppSnackbar', () {
    testWidgets('success shows snackbar with success color', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (ctx) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  onPressed: () => AppSnackbar.success(ctx, '保存成功'),
                  child: const Text('go'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('go'));
      await tester.pump();
      expect(find.byType(SnackBar), findsOneWidget);
      expect(find.text('保存成功'), findsOneWidget);
      final sb = tester.widget<SnackBar>(find.byType(SnackBar));
      expect(sb.backgroundColor, AppTheme.successColor);
    });

    testWidgets('error variant uses red', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (ctx) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  onPressed: () => AppSnackbar.error(ctx, '失败'),
                  child: const Text('go'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('go'));
      await tester.pump();
      final sb = tester.widget<SnackBar>(find.byType(SnackBar));
      expect(sb.backgroundColor, const Color(0xFFE53935));
    });

    testWidgets('warning/info show correctly', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (ctx) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  onPressed: () => AppSnackbar.warning(ctx, '警告'),
                  child: const Text('warn'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('warn'));
      await tester.pump();
      final sb = tester.widget<SnackBar>(find.byType(SnackBar));
      expect(sb.backgroundColor, Colors.orange);
    });

    testWidgets('showWithAction attaches action button', (tester) async {
      var tapped = false;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (ctx) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  onPressed: () => AppSnackbar.showWithAction(
                    ctx,
                    '无权限',
                    '去设置',
                    () => tapped = true,
                  ),
                  child: const Text('go'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('go'));
      await tester.pump();
      // Drain any animations
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('去设置'), findsOneWidget);
      await tester.tap(find.text('去设置'));
      expect(tapped, isTrue);
    });
  });
}
