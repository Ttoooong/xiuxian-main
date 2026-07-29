import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/widgets/retry_view.dart';

void main() {
  Widget wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

  group('RetryView', () {
    testWidgets('renders with default message', (tester) async {
      var tries = 0;
      await tester.pumpWidget(
        wrap(RetryView(onRetry: () => tries++)),
      );
      expect(find.text('加载失败'), findsOneWidget);
      expect(find.byIcon(Icons.cloud_off), findsOneWidget);
      expect(find.text('重试'), findsOneWidget);
      await tester.tap(find.text('重试'));
      expect(tries, 1);
    });

    testWidgets('accepts custom message', (tester) async {
      await tester.pumpWidget(
        wrap(
          RetryView(message: '网络错误', onRetry: () {}),
        ),
      );
      expect(find.text('网络错误'), findsOneWidget);
    });

    testWidgets('respects custom height', (tester) async {
      await tester.pumpWidget(
        wrap(
          SizedBox(
            width: 300,
            child: RetryView(height: 320, onRetry: () {}),
          ),
        ),
      );
      // Find the SizedBox inside the RetryView by matching the height value
      final inner = find
          .byWidgetPredicate(
            (w) => w is SizedBox && w.height == 320,
          )
          .evaluate();
      expect(inner, isNotEmpty);
    });
  });
}
