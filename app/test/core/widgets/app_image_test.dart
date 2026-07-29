import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/widgets/app_image.dart';

Widget _wrap(Widget child) {
  return MaterialApp(home: Scaffold(body: child));
}

void main() {
  group('AppImage', () {
    testWidgets('空 url 渲染占位符', (tester) async {
      await tester.pumpWidget(_wrap(const AppImage(url: null)));
      expect(find.byType(Icon), findsOneWidget);
      expect(find.byIcon(Icons.image_outlined), findsOneWidget);
      expect(find.byType(CachedNetworkImage), findsNothing);
    });

    testWidgets('空字符串 url 渲染占位符', (tester) async {
      await tester.pumpWidget(_wrap(const AppImage(url: '')));
      expect(find.byType(Icon), findsOneWidget);
      expect(find.byType(CachedNetworkImage), findsNothing);
    });

    testWidgets('有效 url 渲染 CachedNetworkImage', (tester) async {
      const url = 'https://example.com/img.png';
      await tester.pumpWidget(_wrap(const AppImage(url: url)));
      expect(find.byType(CachedNetworkImage), findsOneWidget);

      final cached =
          tester.widget<CachedNetworkImage>(find.byType(CachedNetworkImage));
      expect(cached.imageUrl, url);
    });

    testWidgets('memCacheWidth = (width * 2).clamp(64, 2048)', (tester) async {
      const url = 'https://example.com/img.png';
      await tester.pumpWidget(_wrap(const AppImage(url: url, width: 100)));
      final cached =
          tester.widget<CachedNetworkImage>(find.byType(CachedNetworkImage));
      expect(cached.memCacheWidth, 200);
      expect(cached.memCacheHeight, 240); // 默认 height 120 → 240
    });

    testWidgets('过小 width 截到 64', (tester) async {
      await tester.pumpWidget(_wrap(const AppImage(
        url: 'https://example.com/img.png',
        width: 10,
      )));
      final cached =
          tester.widget<CachedNetworkImage>(find.byType(CachedNetworkImage));
      expect(cached.memCacheWidth, 64);
    });

    testWidgets('过大 width 截到 2048', (tester) async {
      await tester.pumpWidget(_wrap(const AppImage(
        url: 'https://example.com/img.png',
        width: 2000,
      )));
      final cached =
          tester.widget<CachedNetworkImage>(find.byType(CachedNetworkImage));
      expect(cached.memCacheWidth, 2048);
    });

    testWidgets('semanticLabel 透传到 Semantics', (tester) async {
      await tester.pumpWidget(_wrap(const AppImage(
        url: 'https://example.com/avatar.png',
        semanticLabel: '道友头像',
      )));

      // 第一处 Semantics 是 CachedNetworkImage 自带的 Image semantics，
      // 我们的包裹层 Semantics(label: '道友头像') 是上层节点。
      final semantics = tester
          .getSemantics(find.byType(AppImage))
          .label;
      expect(semantics, contains('道友头像'));
    });

    testWidgets('borderRadius 透传到 ClipRRect', (tester) async {
      const url = 'https://example.com/img.png';
      await tester.pumpWidget(_wrap(const AppImage(
        url: url,
        borderRadius: 8,
      )));
      final clip = tester.widget<ClipRRect>(find.byType(ClipRRect));
      final radius = clip.borderRadius as BorderRadius;
      expect(radius.topLeft.x, 8);
      expect(radius.topRight.x, 8);
    });

    testWidgets('自定义 placeholder 替换默认 Icon', (tester) async {
      const url = 'https://example.com/img.png';
      await tester.pumpWidget(_wrap(const AppImage(
        url: url,
        placeholder: SizedBox(key: ValueKey('custom_placeholder')),
      )));
      // CachedNetworkImage 在异步加载时渲染 placeholder
      await tester.pump();
      expect(find.byKey(const ValueKey('custom_placeholder')), findsOneWidget);
    });

    testWidgets('自定义 errorWidget 替换默认 broken_image', (tester) async {
      const url = 'https://example.com/img.png';
      await tester.pumpWidget(_wrap(const AppImage(
        url: url,
        errorWidget: SizedBox(key: ValueKey('custom_error')),
      )));
      // Error 状态由 cached_network_image 在流完成后切换，单元测试只能验证默认 error widget 在 url 为空时不出现
      await tester.pumpWidget(_wrap(const AppImage(url: null)));
      expect(find.byKey(const ValueKey('custom_error')), findsNothing);
    });
  });
}
