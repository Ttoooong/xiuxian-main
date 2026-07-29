import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/widgets/error_view.dart';

void main() {
  Widget wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

  group('ErrorView', () {
    testWidgets('renders message', (tester) async {
      await tester.pumpWidget(
        wrap(const ErrorView(message: '加载失败')),
      );
      expect(find.text('加载失败'), findsOneWidget);
      expect(find.byIcon(Icons.error_outline), findsOneWidget);
    });

    testWidgets('renders optional detail', (tester) async {
      await tester.pumpWidget(
        wrap(const ErrorView(message: '失败', detail: '网络异常')),
      );
      expect(find.text('网络异常'), findsOneWidget);
    });

    testWidgets('retry button triggers callback', (tester) async {
      var tries = 0;
      await tester.pumpWidget(
        wrap(
          ErrorView(
            message: '失败',
            onRetry: () => tries++,
          ),
        ),
      );
      await tester.tap(find.text('重试'));
      expect(tries, 1);
    });

    testWidgets('no retry button when callback is null', (tester) async {
      await tester.pumpWidget(
        wrap(const ErrorView(message: '失败')),
      );
      expect(find.byType(ElevatedButton), findsNothing);
    });
  });
}
