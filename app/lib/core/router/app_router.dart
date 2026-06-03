import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../features/auth/presentation/bloc/auth_bloc.dart';
import '../../features/auth/presentation/bloc/auth_state.dart';
import '../../features/auth/presentation/pages/login_page.dart';
import '../../features/auth/presentation/pages/register_page.dart';
import '../../features/home/presentation/pages/home_page.dart';
import '../../features/onboarding/presentation/pages/onboarding_page.dart';
import '../../features/realm/presentation/pages/realm_page.dart';
import '../../features/pill/presentation/pages/pill_page.dart';
import '../../features/skill/presentation/pages/skill_page.dart';
import '../../features/chat/presentation/pages/chat_page.dart';
import '../../features/achievement/presentation/pages/achievement_page.dart';
import '../../features/notification/presentation/pages/notification_page.dart';
import '../../features/item/presentation/pages/herb_page.dart';
import '../../features/item/presentation/pages/artifact_page.dart';
import '../../features/sect/presentation/pages/sect_page.dart';
import '../../features/item/presentation/pages/pet_page.dart';
import '../../features/heaven_trial/presentation/pages/heaven_trial_page.dart';
import '../../features/health/presentation/pages/health_sync_page.dart';
import '../../features/task/presentation/pages/task_page.dart';
import '../../features/friend/presentation/pages/friend_page.dart';
import '../../features/rank/presentation/pages/rank_page.dart';
import '../../features/settings/presentation/pages/settings_page.dart';
import '../../features/trueqi/presentation/pages/true_qi_log_page.dart';
import '../../features/item/presentation/pages/items_screen.dart';

/// Bridges AuthBloc stream into a ChangeNotifier for GoRouter's refreshListenable.
class GoRouterRefreshStream extends ChangeNotifier {
  GoRouterRefreshStream(Stream<dynamic> stream) {
    _subscription = stream.asBroadcastStream().listen((_) => notifyListeners());
  }

  late final StreamSubscription<dynamic> _subscription;

  @override
  void dispose() {
    _subscription.cancel();
    super.dispose();
  }
}

/// Checks onboarding completion from SharedPreferences.
Future<bool> _isOnboardingCompleted() async {
  final prefs = await SharedPreferences.getInstance();
  return prefs.getBool('onboarding_completed') ?? false;
}

/// Creates and configures the app-level GoRouter.
GoRouter createRouter(AuthBloc authBloc) {
  final refreshListenable = GoRouterRefreshStream(authBloc.stream);

  return GoRouter(
    initialLocation: '/',
    refreshListenable: refreshListenable,

    redirect: (context, state) async {
      final authState = authBloc.state;
      final isLoggedIn = authState is AuthAuthenticated;
      final isAuthRoute = state.matchedLocation == '/login' ||
          state.matchedLocation == '/register';
      final isOnboardingRoute = state.matchedLocation == '/onboarding';

      // Not logged in -> force login (unless already on auth pages)
      if (!isLoggedIn && !isAuthRoute) {
        return '/login';
      }

      // Logged in but on auth page -> go home
      if (isLoggedIn && isAuthRoute) {
        return '/';
      }

      // Logged in -> check onboarding
      if (isLoggedIn && !isOnboardingRoute) {
        final completed = await _isOnboardingCompleted();
        if (!completed) {
          return '/onboarding';
        }
      }

      return null; // no redirect
    },

    routes: [
      // Shell route for pages that need the AuthBloc available
      GoRoute(
        path: '/',
        builder: (context, state) => const HomePage(),
      ),
      GoRoute(
        path: '/login',
        builder: (context, state) => const LoginPage(),
      ),
      GoRoute(
        path: '/register',
        builder: (context, state) => const RegisterPage(),
      ),
      GoRoute(
        path: '/onboarding',
        builder: (context, state) => const OnboardingPage(),
      ),
      GoRoute(
        path: '/realm',
        builder: (context, state) => const RealmPage(),
      ),
      GoRoute(
        path: '/pill',
        builder: (context, state) => const PillPage(),
      ),
      GoRoute(
        path: '/skill',
        builder: (context, state) => const SkillPage(),
      ),
      GoRoute(
        path: '/chat',
        builder: (context, state) => const ChatListPage(),
      ),
      GoRoute(
        path: '/chat/:roomId',
        builder: (context, state) {
          final roomId = state.pathParameters['roomId']!;
          final roomName = state.extra as String? ?? '聊天';
          return ChatDetailPage(roomId: roomId, roomName: roomName);
        },
      ),
      GoRoute(
        path: '/achievement',
        builder: (context, state) => const AchievementPage(),
      ),
      GoRoute(
        path: '/notification',
        builder: (context, state) => const NotificationPage(),
      ),
      GoRoute(
        path: '/herb',
        builder: (context, state) => const HerbPage(),
      ),
      GoRoute(
        path: '/artifact',
        builder: (context, state) => const ArtifactPage(),
      ),
      GoRoute(
        path: '/sect',
        builder: (context, state) => const SectPage(),
      ),
      GoRoute(
        path: '/pet',
        builder: (context, state) => const PetPage(),
      ),
      GoRoute(
        path: '/heaven-trial',
        builder: (context, state) => const HeavenTrialPage(),
      ),
      GoRoute(
        path: '/health',
        builder: (context, state) => const HealthSyncPage(),
      ),
      GoRoute(
        path: '/task',
        builder: (context, state) => const TaskPage(),
      ),
      GoRoute(
        path: '/friend',
        builder: (context, state) => const FriendPage(),
      ),
      GoRoute(
        path: '/rank',
        builder: (context, state) => const RankPage(),
      ),
      GoRoute(
        path: '/settings',
        builder: (context, state) => const SettingsPage(),
      ),
      GoRoute(
        path: '/trueqi-log',
        builder: (context, state) => const TrueQiLogPage(),
      ),
      GoRoute(
        path: '/items',
        builder: (context, state) => const ItemsScreen(),
      ),
    ],
  );
}
