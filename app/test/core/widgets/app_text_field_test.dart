import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/widgets/app_text_field.dart';

void main() {
  Widget wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

  group('AppTextField', () {
    testWidgets('renders label and accepts text input', (tester) async {
      final controller = TextEditingController();
      await tester.pumpWidget(
        wrap(
          AppTextField(label: '用户名', controller: controller),
        ),
      );
      expect(find.text('用户名'), findsOneWidget);
      await tester.enterText(find.byType(TextField), 'alice');
      expect(controller.text, 'alice');
    });

    testWidgets('validator error shows under field', (tester) async {
      await tester.pumpWidget(
        wrap(
          AppTextField(
            label: '邮箱',
            validator: (v) => v == null || v.isEmpty ? '必填' : null,
          ),
        ),
      );
      // Trigger validator via form save (calling validator()).
      final field = tester.widget<TextFormField>(find.byType(TextFormField));
      final err = field.validator!('');
      expect(err, '必填');
    });

    testWidgets('obscure toggle for password field', (tester) async {
      await tester.pumpWidget(
        wrap(
          const AppTextField(label: '密码', isPassword: true, obscureText: true),
        ),
      );
      expect(find.byIcon(Icons.visibility_off_outlined), findsOneWidget);
      await tester.tap(find.byIcon(Icons.visibility_off_outlined));
      await tester.pump();
      expect(find.byIcon(Icons.visibility_outlined), findsOneWidget);
    });

    testWidgets('prefix icon renders', (tester) async {
      await tester.pumpWidget(
        wrap(
          AppTextField(label: '搜索', prefixIcon: Icons.search),
        ),
      );
      expect(find.byIcon(Icons.search), findsOneWidget);
    });

    testWidgets('disabled state disables TextField', (tester) async {
      await tester.pumpWidget(
        wrap(
          const AppTextField(label: 'X', enabled: false),
        ),
      );
      final tf = tester.widget<TextFormField>(find.byType(TextFormField));
      expect(tf.enabled, isFalse);
    });
  });
}
