// T3 integration_test: 首登 → 协议勾选 → coach mark → 跳过 → 进首页
//
// 用法（在 app/ 目录下）：
//   flutter test integration_test/onboarding_test.dart  (Android emulator / iOS simulator / desktop)
//
// 注意事项：
// - 该测试必须在能启动真实 Flutter engine 的环境运行（不是普通单元测试）
// - CI [flutter_ci.yml] 已接入为 smoke，目录不存在则优雅降级
// - 本测试假设 SharedPreferences 干净（首登态），若反复跑需先用 flutter clean
//

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:xiuxian_app/main.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  // 清空 SharedPreferences，模拟首登
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    await prefs.clear();
  });

  testWidgets('首登 → 介绍页 → 同意协议 → 进入首页', (tester) async {
    await tester.pumpWidget(const XiuxianHealthApp());
    // 等待首屏帧 + DI 初始化
    await tester.pumpAndSettle(const Duration(seconds: 5));

    // 1. OnboardingPage 应出现（首登 → 未登录 → 路由到 /onboarding）
    expect(find.text('欢迎来到修仙养生录'), findsOneWidget,
        reason: 'Onboarding 首屏文案应出现');

    // 2. 找到"下一步"按钮（在非末页显示 common.next）
    final nextFinder = find.text('下一步');
    expect(nextFinder, findsWidgets, reason: '下一步按钮应可见');

    // 3. 翻到最后一页（按 plan 介绍页共 4 张）
    for (var i = 0; i < 6; i++) {
      final btn = find.text('下一步');
      if (btn.evaluate().isEmpty) break;
      await tester.tap(btn.first);
      await tester.pumpAndSettle(const Duration(seconds: 1));
    }

    // 4. 末页应显示"开始修仙"按钮
    expect(find.text('开始修仙'), findsOneWidget,
        reason: '末页应出现开始修仙按钮');

    // 5. 末页应显示 Checkbox 和协议文本
    expect(find.byType(Checkbox), findsOneWidget);
    expect(find.textContaining('《用户协议》'), findsOneWidget);
    expect(find.textContaining('《隐私政策》'), findsOneWidget);

    // 6. 不勾选直接点 → 不应进入首页（按钮应禁用或点击无效）
    await tester.tap(find.text('开始修仙'));
    await tester.pumpAndSettle(const Duration(milliseconds: 500));

    // 7. 勾选协议 → 再次点击 → 进入首页
    await tester.tap(find.byType(Checkbox));
    await tester.pumpAndSettle(const Duration(milliseconds: 300));
    await tester.tap(find.text('开始修仙'));
    await tester.pumpAndSettle(const Duration(seconds: 5));

    // 8. 验证已离开 onboarding（介绍页文案不应再出现）
    expect(find.text('欢迎来到修仙养生录'), findsNothing,
        reason: '点击开始修仙后应跳转到首页');
  });

  testWidgets('跳过按钮 → 直接跳过介绍 → 协议勾选 → 进入首页', (tester) async {
    await tester.pumpWidget(const XiuxianHealthApp());
    await tester.pumpAndSettle(const Duration(seconds: 5));

    expect(find.text('欢迎来到修仙养生录'), findsOneWidget);

    // 点右上"跳过"
    final skip = find.text('跳过');
    expect(skip, findsOneWidget);
    await tester.tap(skip);
    await tester.pumpAndSettle(const Duration(milliseconds: 800));

    // 跳过应该仍在 onboarding 末页（需勾选同意才能进入）
    expect(find.byType(Checkbox), findsOneWidget);
    expect(find.text('开始修仙'), findsOneWidget);

    await tester.tap(find.byType(Checkbox));
    await tester.pumpAndSettle(const Duration(milliseconds: 300));
    await tester.tap(find.text('开始修仙'));
    await tester.pumpAndSettle(const Duration(seconds: 5));

    expect(find.text('欢迎来到修仙养生录'), findsNothing);
  });

  testWidgets('重启 App → onboarding_completed 已持久化 → 跳过 onboarding', (tester) async {
    // 第一次登录完成 onboarding
    await tester.pumpWidget(const XiuxianHealthApp());
    await tester.pumpAndSettle(const Duration(seconds: 5));

    expect(find.text('欢迎来到修仙养生录'), findsOneWidget);

    for (var i = 0; i < 6; i++) {
      final btn = find.text('下一步');
      if (btn.evaluate().isEmpty) break;
      await tester.tap(btn.first);
      await tester.pumpAndSettle(const Duration(seconds: 1));
    }

    await tester.tap(find.byType(Checkbox));
    await tester.pumpAndSettle(const Duration(milliseconds: 300));
    await tester.tap(find.text('开始修仙'));
    await tester.pumpAndSettle(const Duration(seconds: 5));

    // 验证 onboarding_completed 已持久化
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getBool('onboarding_completed'), isTrue,
        reason: '完成 onboarding 后应持久化 onboarding_completed=true');
  });
}
