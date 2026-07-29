import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/widgets/empty_view.dart';

void main() {
  Widget wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

  group('EmptyView', () {
    testWidgets('renders title and default icon', (tester) async {
      await tester.pumpWidget(
        wrap(const EmptyView(title: '暂无数据')),
      );
      expect(find.text('暂无数据'), findsOneWidget);
      expect(find.byIcon(Icons.inbox_outlined), findsOneWidget);
    });

    testWidgets('renders subtitle when provided', (tester) async {
      await tester.pumpWidget(
        wrap(
          const EmptyView(
            title: '空',
            subtitle: '下拉刷新试试',
          ),
        ),
      );
      expect(find.text('下拉刷新试试'), findsOneWidget);
    });

    testWidgets('action button triggers callback', (tester) async {
      var tapped = false;
      await tester.pumpWidget(
        wrap(
          EmptyView(
            title: '空',
            actionLabel: '刷新',
            onAction: () => tapped = true,
          ),
        ),
      );
      await tester.tap(find.text('刷新'));
      expect(tapped, isTrue);
    });

    testWidgets('no action button when actionLabel is null', (tester) async {
      await tester.pumpWidget(
        wrap(const EmptyView(title: '空')),
      );
      expect(find.byType(ElevatedButton), findsNothing);
    });
  });
}
