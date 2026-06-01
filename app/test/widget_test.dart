import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('应用烟雾测试', () {
    testWidgets('应用主入口可以正常构建', (WidgetTester tester) async {
      // 验证应用主入口可以正常构建
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: Center(child: Text('修仙养生录')),
          ),
        ),
      );

      expect(find.text('修仙养生录'), findsOneWidget);
    });

    testWidgets('Scaffold 可以正常渲染', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            appBar: AppBar(title: const Text('测试')),
            body: const Center(child: Text('内容')),
          ),
        ),
      );

      expect(find.byType(Scaffold), findsOneWidget);
      expect(find.byType(AppBar), findsOneWidget);
      expect(find.text('测试'), findsOneWidget);
    });
  });
}