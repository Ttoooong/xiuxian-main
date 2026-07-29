import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/widgets/app_button.dart';

void main() {
  Widget wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

  group('AppButton', () {
    testWidgets('primary renders label and triggers onPressed', (tester) async {
      var taps = 0;
      await tester.pumpWidget(
        wrap(
          AppButton(
            label: '保存',
            onPressed: () => taps++,
          ),
        ),
      );
      expect(find.text('保存'), findsOneWidget);
      await tester.tap(find.text('保存'));
      expect(taps, 1);
    });

    testWidgets('disabled state: onPressed=null', (tester) async {
      await tester.pumpWidget(
        wrap(const AppButton(label: 'X', onPressed: null)),
      );
      final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
      expect(btn.onPressed, isNull);
    });

    testWidgets('isLoading shows spinner instead of label', (tester) async {
      await tester.pumpWidget(
        wrap(const AppButton(label: '保存', isLoading: true)),
      );
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      expect(find.text('保存'), findsNothing);
    });

    testWidgets('outline variant uses OutlinedButton', (tester) async {
      await tester.pumpWidget(
        wrap(
          AppButton(
            label: '取消',
            variant: ButtonVariant.outline,
            onPressed: () {},
          ),
        ),
      );
      expect(find.byType(OutlinedButton), findsOneWidget);
    });

    testWidgets('text variant uses TextButton', (tester) async {
      await tester.pumpWidget(
        wrap(
          AppButton(
            label: '跳过',
            variant: ButtonVariant.text,
            onPressed: () {},
          ),
        ),
      );
      expect(find.byType(TextButton), findsOneWidget);
    });

    testWidgets('icon prefix renders Icon + Text row', (tester) async {
      await tester.pumpWidget(
        wrap(
          AppButton(
            label: '保存',
            icon: Icons.save,
            onPressed: () {},
          ),
        ),
      );
      expect(find.byIcon(Icons.save), findsOneWidget);
      expect(find.text('保存'), findsOneWidget);
    });
  });
}
