import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/widgets/paginated_list.dart';

/// Test fixture: deterministic fetcher we can control from outside.
class _Fixture {
  final List<List<String>> pages = [
    <String>['a', 'b', 'c'],
    <String>['d', 'e'],
    <String>[],
  ];
  int callCount = 0;
  bool shouldThrow = false;

  Future<List<String>> fetch(int page) async {
    callCount++;
    if (shouldThrow) throw Exception('simulated network error');
    if (page >= pages.length) return const <String>[];
    return pages[page];
  }
}

Widget _wrap(Widget child) {
  return MaterialApp(home: Scaffold(body: child));
}

Widget _itemBuilder(BuildContext context, String item, int index) {
  return ListTile(title: Text(item), key: ValueKey(item));
}

void main() {
  group('PaginatedList', () {
    testWidgets('首屏 spinner → 拉到第一批', (tester) async {
      final f = _Fixture();
      await tester.pumpWidget(_wrap(PaginatedList<String>(
        fetcher: f.fetch,
        itemBuilder: _itemBuilder,
      )));

      // 首屏显示 spinner（_isLoading=true）
      expect(find.byType(CircularProgressIndicator), findsOneWidget);

      // 等异步加载完成
      await tester.pumpAndSettle();

      expect(find.text('a'), findsOneWidget);
      expect(find.text('b'), findsOneWidget);
      expect(find.text('c'), findsOneWidget);
      expect(find.text('d'), findsNothing); // 第二页还没加载
      expect(f.callCount, 1);
    });

    testWidgets('滚动触底加载下一页', (tester) async {
      final f = _Fixture();
      await tester.pumpWidget(_wrap(PaginatedList<String>(
        fetcher: f.fetch,
        itemBuilder: _itemBuilder,
        pageSize: 3,
      )));
      await tester.pumpAndSettle();

      // 滚动到底部触发下一页
      await tester.fling(
        find.byType(ListView),
        const Offset(0, -1000),
        1000,
      );
      await tester.pumpAndSettle();

      expect(find.text('d'), findsOneWidget);
      expect(find.text('e'), findsOneWidget);
      expect(f.callCount, greaterThanOrEqualTo(2));
    });

    testWidgets('空数据 → 显示 EmptyView', (tester) async {
      final f = _Fixture()..pages[0] = <String>[];
      await tester.pumpWidget(_wrap(PaginatedList<String>(
        fetcher: f.fetch,
        itemBuilder: _itemBuilder,
        emptyView: const Text('NO_DATA_HERE'),
      )));
      await tester.pumpAndSettle();

      expect(find.text('NO_DATA_HERE'), findsOneWidget);
      expect(find.byType(ListView), findsNothing);
    });

    testWidgets('fetch 失败 → 显示错误视图 + 重试按钮', (tester) async {
      final f = _Fixture()..shouldThrow = true;
      await tester.pumpWidget(_wrap(PaginatedList<String>(
        fetcher: f.fetch,
        itemBuilder: _itemBuilder,
        errorView: const Text('ERR_VIEW'),
      )));
      await tester.pumpAndSettle();

      expect(find.text('ERR_VIEW'), findsOneWidget);
    });

    testWidgets('下拉刷新重新拉取', (tester) async {
      final f = _Fixture();
      await tester.pumpWidget(_wrap(PaginatedList<String>(
        fetcher: f.fetch,
        itemBuilder: _itemBuilder,
      )));
      await tester.pumpAndSettle();
      expect(f.callCount, 1);

      await tester.fling(
        find.byType(ListView),
        const Offset(0, 300),
        1000,
      );
      await tester.pumpAndSettle();

      // 刷新触发 _loadFirst 重新跑 → fetcher 又被调一次
      expect(f.callCount, 2);
    });

    testWidgets('末尾不再加 spinner 行（hasMore=false）', (tester) async {
      final f = _Fixture()..pages[0] = <String>['only-one'];
      await tester.pumpWidget(_wrap(PaginatedList<String>(
        fetcher: f.fetch,
        itemBuilder: _itemBuilder,
        pageSize: 5, // 大于 items，所以 _hasMore=false
      )));
      await tester.pumpAndSettle();

      expect(find.text('only-one'), findsOneWidget);
      // 不应有末尾 loading spinner
      expect(find.byType(CircularProgressIndicator), findsNothing);
    });
  });
}
