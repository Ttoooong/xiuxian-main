import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:xiuxian_app/core/theme/app_theme.dart';
import 'package:xiuxian_app/features/onboarding/presentation/pages/onboarding_page.dart';

void main() {
  testWidgets('Onboarding: first page visible at start', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        home: const OnboardingPage(),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('欢迎来到修仙养生录'), findsOneWidget);
  });

  testWidgets('Onboarding: swiping through reaches the agreement page',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light,
        home: const OnboardingPage(),
      ),
    );
    await tester.pumpAndSettle();

    // Advance through 4 swipes to reach page index 4 (last)
    for (int i = 0; i < 4; i++) {
      await tester.drag(find.byType(PageView), const Offset(-400, 0));
      await tester.pumpAndSettle(const Duration(milliseconds: 350));
    }

    // Final page must offer a Checkbox + start button
    expect(find.byType(Checkbox), findsOneWidget);

    // Tapping the checkbox should toggle it without crashing
    await tester.tap(find.byType(Checkbox));
    await tester.pumpAndSettle();
  });
}
