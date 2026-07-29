import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_snackbar.dart';
import '../../../../l10n/translations.dart';
import '../../../settings/presentation/pages/legal_page.dart';


class OnboardingPage extends StatefulWidget {
  const OnboardingPage({super.key});

  @override
  State<OnboardingPage> createState() => _OnboardingPageState();
}

class _OnboardingPageState extends State<OnboardingPage> {
  final PageController _pageController = PageController();
  int _currentPage = 0;
  bool _agreedToTerms = false;

  static final _pages = [
    _OnboardingStep(
      icon: Icons.self_improvement,
      title: '欢迎来到修仙养生录',
      subtitle: "将你的日常${t('health.exercise')}数据转化为修仙进度",
      description: "走路、${t('health.running')}、${t('health.exercise')}……每一次锻炼都会化为${t('common.qi')}，助你突破${t('realm.title')}",
      color: AppTheme.realmColor,
    ),
    _OnboardingStep(
      icon: Icons.bolt,
      title: "${t('common.qi')}${t('home.tab_practice')}",
      subtitle: "${t('health.exercise')}即${t('home.tab_practice')}，${t('health.steps')}生${t('common.qi')}",
      description: "每日${t('health.steps')}、${t('health.running')}、${t('health.cycling')}、${t('health.exercise')}时长都会按比例转化为${t('common.qi')}，${t('realm.title')}越高加成越多",
      color: AppTheme.trueQiColor,
    ),
    _OnboardingStep(
      icon: Icons.auto_awesome,
      title: "${t('realm.title')}突破",
      subtitle: '从凡人到仙人，层层突破',
      description: "积累${t('common.qi')}${t('common.done')}突破${t('task.title')}，经历${t('heaven_trial.title')}考验，从练气期一路飞升至仙人${t('realm.title')}",
      color: AppTheme.realmColor,
    ),
    _OnboardingStep(
      icon: Icons.group,
      title: "宗门与${t('friend.title')}",
      subtitle: '修仙路上不孤单',
      description: "${t('sect.join')}结交同道，与${t('friend.title')}互相比拼，在${t('rank.title')}上留下你的名字",
      color: AppTheme.sectColor,
    ),
    _OnboardingStep(
      icon: Icons.emoji_events,
      title: "${t('achievement.title')}与荣耀",
      subtitle: '每一步都值得纪念',
      description: "解锁${t('achievement.title')}获取奖励，${t('pill.title')}${t('skill.title')}助你${t('home.tab_practice')}，VIP特权加速飞升",
      color: AppTheme.stepsColor,
    ),
  ];

  void _nextPage() {
    if (_currentPage < _pages.length - 1) {
      _pageController.nextPage(
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
    } else {
      _completeOnboarding();
    }
  }

  void _skip() {
    _completeOnboarding();
  }

  Future<void> _completeOnboarding() async {
    if (!_agreedToTerms) {
      AppSnackbar.warning(context, t('legal.onboarding_agree_required'));
      return;
    }
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('onboarding_completed', true);
    await prefs.setBool('terms_accepted', true);

    if (!mounted) return;
    context.go('/');
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Align(
              alignment: Alignment.topRight,
              child: TextButton(
                onPressed: _skip,
                child: Text(t('heaven_trial.skip'), style: TextStyle(color: Colors.grey.shade600)),
              ),
            ),
            Expanded(
              child: PageView.builder(
                controller: _pageController,
                itemCount: _pages.length,
                onPageChanged: (index) => setState(() => _currentPage = index),
                itemBuilder: (context, index) => _buildPage(_pages[index]),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: List.generate(
                      _pages.length,
                      (i) => AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        margin: const EdgeInsets.symmetric(horizontal: 4),
                        width: _currentPage == i ? 24 : 8,
                        height: 8,
                        decoration: BoxDecoration(
                          color: _currentPage == i ? _pages[i].color : Colors.grey.shade300,
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 24),
                  if (_currentPage == _pages.length - 1)
                    _buildAgreementCheckbox(),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: _nextPage,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: _pages[_currentPage].color,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: Text(
                        _currentPage == _pages.length - 1 ? '开始修仙' : t('common.next'),
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildAgreementCheckbox() {
    return Column(
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Checkbox(
              value: _agreedToTerms,
              onChanged: (v) => setState(() => _agreedToTerms = v ?? false),
            ),
            Expanded(
              child: Text.rich(
                TextSpan(
                  style: TextStyle(fontSize: 12, color: Colors.grey.shade700, height: 1.5),
                  children: [
                    TextSpan(text: t('legal.onboarding_agree_prefix')),
                    TextSpan(
                      text: '《${t('settings.user_agreement')}》',
                      style: TextStyle(color: Theme.of(context).primaryColor),
                      recognizer: null,
                    ),
                    const TextSpan(text: '与'),
                    TextSpan(
                      text: '《${t('settings.privacy_policy')}》',
                      style: TextStyle(color: Theme.of(context).primaryColor),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceEvenly,
          children: [
            TextButton(
              onPressed: () => _openLegalDoc('user_agreement'),
              child: Text(t('settings.user_agreement')),
            ),
            TextButton(
              onPressed: () => _openLegalDoc('privacy_policy'),
              child: Text(t('settings.privacy_policy')),
            ),
          ],
        ),
      ],
    );
  }

  Future<void> _openLegalDoc(String type) async {
    final path = type == 'user_agreement'
        ? 'assets/legal/user_agreement.txt'
        : 'assets/legal/privacy_policy.txt';
    final titleKey = type == 'user_agreement'
        ? 'settings.user_agreement'
        : 'settings.privacy_policy';
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => LegalPage(title: t(titleKey), assetPath: path),
      ),
    );
  }

  Widget _buildPage(_OnboardingStep page) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 32),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          TweenAnimationBuilder<double>(
            tween: Tween(begin: 0.8, end: 1.0),
            duration: const Duration(milliseconds: 400),
            curve: Curves.easeOutBack,
            builder: (context, scale, child) {
              return Transform.scale(scale: scale, child: child);
            },
            child: Container(
              width: 140,
              height: 140,
              decoration: BoxDecoration(
                color: page.color.withValues(alpha:0.1),
                shape: BoxShape.circle,
              ),
              child: Icon(page.icon, size: 72, color: page.color),
            ),
          ),
          const SizedBox(height: 40),
          Text(
            page.title,
            style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 8),
          Text(
            page.subtitle,
            style: TextStyle(fontSize: 16, color: page.color, fontWeight: FontWeight.w600),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 16),
          Text(
            page.description,
            style: TextStyle(fontSize: 15, color: Colors.grey.shade600, height: 1.6),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

class _OnboardingStep {
  final IconData icon;
  final String title;
  final String subtitle;
  final String description;
  final Color color;

  const _OnboardingStep({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.description,
    required this.color,
  });
}
