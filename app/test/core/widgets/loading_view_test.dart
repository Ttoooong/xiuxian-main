import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/widgets/loading_view.dart';

Widget _wrap(Widget child) {
  return MaterialApp(home: Scaffold(body: child));
}

void main() {
  group('LoadingView', () {
    testWidgets('spinner renders CircularProgressIndicator', (tester) async {
      await tester.pumpWidget(_wrap(const LoadingView.spinner()));
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('spinner with optional message', (tester) async {
      await tester.pumpWidget(_wrap(const LoadingView.spinner(message: '加载中…')));
      expect(find.text('加载中…'), findsOneWidget);
    });

    testWidgets('linear renders LinearProgressIndicator', (tester) async {
      await tester.pumpWidget(_wrap(const LoadingView.linear()));
      expect(find.byType(LinearProgressIndicator), findsOneWidget);
    });

    testWidgets('skeleton renders N cards', (tester) async {
      await tester
          .pumpWidget(_wrap(const LoadingView.skeleton(skeletonItemCount: 3)));
      // First frame: cards mounted. Pump one more to settle AnimationController.
      await tester.pump(const Duration(milliseconds: 16));
      // ListView.separated renders 3 Card widgets
      expect(find.byType(Card), findsNWidgets(3));
    });
  });
}
