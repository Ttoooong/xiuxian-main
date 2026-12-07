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
import '../../features/sect/presentation/pages/my_join_requests_page.dart';
import '../../features/sect/presentation/pages/pending_join_requests_page.dart';
import '../../features/item/presentation/pages/pet_page.dart';
import '../../features/heaven_trial/presentation/pages/heaven_trial_page.dart';
import '../../features/health/presentation/pages/health_sync_page.dart';
import '../../features/task/presentation/pages/task_page.dart';
import '../../features/friend/presentation/pages/friend_page.dart';
import '../../features/friend/presentation/pages/friend_profile_page.dart';
import '../../features/friend/presentation/pages/friend_recommendation_page.dart';
import '../../features/chat/presentation/pages/chat_search_page.dart';
import '../../features/moments/presentation/pages/moments_page.dart';
import '../../features/moments/presentation/pages/post_publish_page.dart';
import '../../features/moments/presentation/pages/post_detail_page.dart';
import '../../features/rank/presentation/pages/rank_page.dart';
import '../../features/settings/presentation/pages/settings_page.dart';
import '../../features/admin/presentation/pages/admin_audit_page.dart';
import '../../features/trueqi/presentation/pages/true_qi_log_page.dart';
import '../../features/item/presentation/pages/items_screen.dart';
import '../../features/vip/presentation/pages/vip_purchase_page.dart';
import '../../features/vip/presentation/pages/order_list_page.dart';
import '../../features/vip/presentation/pages/order_detail_page.dart';
import '../../features/vip/presentation/pages/coupon_page.dart';
import '../../features/vip/presentation/pages/invoice_page.dart';
import '../../features/wuxing_realm/presentation/pages/wuxing_realm_page.dart';
import '../../features/jianghu/presentation/pages/jianghu_page.dart';
import '../../features/story/presentation/pages/story_page.dart';
import '../../features/codex/presentation/pages/codex_page.dart';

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

/// 根导航器 key —— 供推送/深链在 widget 树外触发导航（T5.4）。
final GlobalKey<NavigatorState> rootNavigatorKey =
    GlobalKey<NavigatorState>(debugLabel: 'root');

/// 全局 GoRouter 引用，由 [createRouter] 赋值。
/// 推送点击、深链解析等非 UI 上下文通过它跳转。
GoRouter? _appRouter;
GoRouter? get appRouter => _appRouter;

/// 深链跳转到聊天详情页（T5.4：xiuxian://chat/{roomId} 或推送 data.roomId）。
/// 路由未就绪（冷启动早期）时静默忽略，交由启动流程正常落地首页。
void navigateToChat(String roomId, {String? roomName, String? peerId}) {
  final router = _appRouter;
  if (router == null || roomId.isEmpty) return;
  router.go('/chat/$roomId', extra: {
    if (roomName != null) 'roomName': roomName,
    if (peerId != null) 'peerId': peerId,
  });
}

/// Creates and configures the app-level GoRouter.
GoRouter createRouter(AuthBloc authBloc) {
  final refreshListenable = GoRouterRefreshStream(authBloc.stream);

  final router = GoRouter(
    navigatorKey: rootNavigatorKey,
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
          String roomName = '聊天';
          String peerId = '';
          final extra = state.extra;
          if (extra is String) {
            roomName = extra;
          } else if (extra is Map) {
            roomName = (extra['roomName'] as String?) ?? roomName;
            peerId = (extra['peerId'] as String?) ?? peerId;
          }
          return ChatDetailPage(
            roomId: roomId,
            roomName: roomName,
            peerId: peerId,
          );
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
        path: '/sect/join-requests/mine',
        builder: (context, state) => const MyJoinRequestsPage(),
      ),
      GoRoute(
        path: '/sect/join-requests/pending/:sectId',
        builder: (context, state) {
          final sectId = state.pathParameters['sectId']!;
          // sectName 通过 query 传入；若无则降级显示 sectId 前 8 位
          final name = state.uri.queryParameters['name'] ?? '宗门';
          return PendingJoinRequestsPage(sectId: sectId, sectName: name);
        },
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
        path: '/friend/recommendations',
        builder: (context, state) => const FriendRecommendationPage(),
      ),
      GoRoute(
        path: '/friend/profile/:userId',
        builder: (context, state) {
          final userId = state.pathParameters['userId']!;
          return FriendProfilePage(userId: userId);
        },
      ),
      GoRoute(
        path: '/moments',
        builder: (context, state) => const MomentsPage(),
      ),
      GoRoute(
        path: '/moments/publish',
        builder: (context, state) => const PostPublishPage(),
      ),
      GoRoute(
        path: '/moments/:postId',
        builder: (context, state) {
          final postId = state.pathParameters['postId']!;
          return PostDetailPage(postId: postId);
        },
      ),
      GoRoute(
        path: '/chat/search',
        builder: (context, state) => const ChatSearchPage(),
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
      GoRoute(
        path: '/vip',
        builder: (context, state) => const VipPurchasePage(),
      ),
      GoRoute(
        path: '/orders',
        builder: (context, state) => const OrderListPage(),
      ),
      GoRoute(
        path: '/order/:id',
        builder: (context, state) {
          final id = state.pathParameters['id']!;
          return OrderDetailPage(orderId: id);
        },
      ),
      GoRoute(
        path: '/coupons',
        builder: (context, state) => const CouponPage(),
      ),
      GoRoute(
        path: '/invoices',
        builder: (context, state) => const InvoicePage(),
      ),
      GoRoute(
        path: '/admin/audit',
        builder: (context, state) => const AdminAuditPage(),
      ),
      GoRoute(
        path: '/wuxing-realm',
        builder: (context, state) => const WuxingRealmPage(),
      ),
      GoRoute(
        path: '/jianghu',
        builder: (context, state) => const JianghuPage(),
      ),
      GoRoute(
        path: '/story',
        builder: (context, state) => const StoryPage(),
      ),
      GoRoute(
        path: '/codex',
        builder: (context, state) => const CodexPage(),
      ),
    ],
  );

  _appRouter = router;
  return router;
}
