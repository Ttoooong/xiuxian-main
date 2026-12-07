import 'package:get_it/get_it.dart';

import '../config/game_config_service.dart';
import '../network/api_client.dart';
import '../network/ws_client.dart';
import '../push/push_service.dart';
import '../storage/secure_storage.dart';
import '../presence/presence_api_service.dart';
import '../theme/theme_cubit.dart';
import '../theme/text_scale_cubit.dart';
import '../../features/auth/data/repositories/auth_repository_impl.dart';
import '../../features/auth/domain/repositories/auth_repository.dart';
import '../../features/auth/presentation/bloc/auth_bloc.dart';
import '../../features/home/presentation/bloc/home_bloc.dart';
import '../../features/health/data/services/health_api_service.dart';
import '../../features/health/data/services/health_device_service.dart';
import '../../features/health/data/services/auto_sync_service.dart';
import '../../features/health/presentation/bloc/health_bloc.dart';
import '../../features/realm/presentation/bloc/realm_bloc.dart';
import '../../features/heaven_trial/presentation/bloc/heaven_trial_bloc.dart';
import '../../features/friend/presentation/bloc/friend_bloc.dart';
import '../../features/sect/presentation/bloc/sect_bloc.dart';
import '../../features/sect/presentation/bloc/sect_join_request_bloc.dart';
import '../../features/rank/data/services/rank_api_service.dart';
import '../../features/trueqi/data/services/true_qi_api_service.dart';
import '../../features/sect/data/services/sect_api_service.dart';
import '../../features/skill/data/services/skill_api_service.dart';
import '../../features/realm/data/services/realm_api_service.dart';
import '../../features/pill/data/services/pill_api_service.dart';
import '../../features/achievement/data/services/achievement_api_service.dart';
import '../../features/notification/data/services/notification_api_service.dart';
import '../../features/chat/data/services/chat_api_service.dart';
import '../../features/friend/data/services/friend_api_service.dart';
import '../../features/item/data/services/item_api_service.dart';
import '../../features/heaven_trial/data/services/heaven_trial_api_service.dart';
import '../../features/task/data/services/task_api_service.dart';
import '../../features/settings/data/services/settings_api_service.dart';
import '../../features/settings/data/services/gdpr_service.dart';
import '../../features/moments/data/services/moments_api_service.dart';
import '../../features/chat/presentation/bloc/chat_list_bloc.dart';
import '../../features/chat/presentation/bloc/chat_detail_bloc.dart';
import '../../features/notification/presentation/bloc/notification_bloc.dart';
import '../../features/moments/presentation/bloc/moments_bloc.dart';
import '../../features/vip/data/services/vip_api_service.dart';
import '../../features/vip/presentation/bloc/vip_bloc.dart';
import '../../features/push/data/services/push_api_service.dart';
import '../../features/wuxing_realm/data/services/wuxing_realm_api_service.dart';
import '../../features/wuxing_realm/presentation/bloc/wuxing_realm_bloc.dart';
import '../../features/jianghu/data/services/jianghu_api_service.dart';
import '../../features/jianghu/presentation/bloc/jianghu_bloc.dart';
import '../../features/story/data/services/story_api_service.dart';
import '../../features/story/presentation/bloc/story_bloc.dart';
import '../../features/codex/data/services/codex_api_service.dart';
import '../../features/codex/presentation/bloc/codex_bloc.dart';

/// 全局服务定位器
final getIt = GetIt.instance;

/// 配置依赖注入
Future<void> configureDependencies() async {
  // 核心服务
  _registerCoreServices();

  // WS 客户端（单例，在核心服务之后）
  _registerWsClient();

  // 认证模块
  _registerAuthModule();

  // 业务模块
  _registerHomeModule();
  _registerHealthModule();
  _registerRankModule();
  _registerTrueQiModule();
  _registerSectModule();
  _registerSkillModule();
  _registerRealmModule();
  _registerPillModule();
  _registerAchievementModule();
  _registerNotificationModule();
  _registerChatModule();
  _registerFriendModule();
  _registerItemModule();
  _registerHeavenTrialModule();
  _registerTaskModule();
  _registerSettingsModule();
  _registerMomentsModule();
  _registerVipModule();
  _registerPushModule();

  // 武侠模块（Phase 1-3）
  _registerWuxingRealmModule();
  _registerJianghuModule();
  _registerStoryModule();
  _registerCodexModule();
}

/// 注册核心服务
void _registerCoreServices() {
  // 安全存储 - 单例
  getIt.registerSingleton<SecureStorage>(SecureStorage.instance);

  // API 客户端 - 单例
  getIt.registerSingleton<ApiClient>(
    ApiClient(secureStorage: getIt<SecureStorage>()),
  );

  // 游戏配置 - 单例
  getIt.registerSingleton<GameConfigService>(
    GameConfigService(getIt<ApiClient>()),
  );

  // 主题模式 - 单例
  getIt.registerLazySingleton<ThemeCubit>(() => ThemeCubit());

  // 文字缩放 cubit（T2.5 大字体调试）
  getIt.registerLazySingleton<TextScaleCubit>(() => TextScaleCubit());
}

/// 注册 WebSocket 客户端
void _registerWsClient() {
  getIt.registerSingleton<WsClient>(WsClient.instance);

  // Presence API 服务
  getIt.registerLazySingleton<PresenceApiService>(
    () => PresenceApiService(getIt<ApiClient>()),
  );

  // Moments API 服务
  getIt.registerLazySingleton<MomentsApiService>(
    () => MomentsApiService(getIt<ApiClient>()),
  );
}

/// 注册认证模块
void _registerAuthModule() {
  // 仓库
  getIt.registerLazySingleton<AuthRepository>(
    () => AuthRepositoryImpl(
      apiClient: getIt<ApiClient>(),
      secureStorage: getIt<SecureStorage>(),
    ),
  );

  // BLoC - 全局单例，所有页面共享同一实例
  getIt.registerLazySingleton<AuthBloc>(
    () => AuthBloc(authRepository: getIt<AuthRepository>()),
  );
}

/// 注册首页模块
void _registerHomeModule() {
  getIt.registerFactory<HomeBloc>(
    () => HomeBloc(
      authBloc: getIt<AuthBloc>(),
      notificationApiService: getIt<NotificationApiService>(),
      realmApiService: getIt<RealmApiService>(),
      itemApiService: getIt<ItemApiService>(),
      apiClient: getIt<ApiClient>(),
    ),
  );
}

/// 注册健康模块
void _registerHealthModule() {
  getIt.registerLazySingleton<HealthApiService>(
    () => HealthApiService(getIt<ApiClient>()),
  );

  getIt.registerLazySingleton<HealthDeviceService>(
    () => HealthDeviceService(),
  );

  getIt.registerLazySingleton<AutoSyncService>(
    () => AutoSyncService(
      deviceService: getIt<HealthDeviceService>(),
      apiService: getIt<HealthApiService>(),
      achievementApiService: getIt<AchievementApiService>(),
    ),
  );

  getIt.registerFactory<HealthBloc>(
    () => HealthBloc(
      healthApiService: getIt<HealthApiService>(),
      deviceService: getIt<HealthDeviceService>(),
    ),
  );
}

/// 注册排行榜模块
void _registerRankModule() {
  getIt.registerLazySingleton<RankApiService>(
    () => RankApiService(getIt<ApiClient>()),
  );
}

/// 注册真气模块
void _registerTrueQiModule() {
  getIt.registerLazySingleton<TrueQiApiService>(
    () => TrueQiApiService(getIt<ApiClient>()),
  );
}

/// 注册宗门模块
void _registerSectModule() {
  getIt.registerLazySingleton<SectApiService>(
    () => SectApiService(getIt<ApiClient>()),
  );

  getIt.registerFactory<SectBloc>(
    () => SectBloc(sectApiService: getIt<SectApiService>()),
  );

  // Plan 2 T4.3：加入申请 BLoC 全局唯一（需永久订阅 WS 实时推送）
  getIt.registerLazySingleton<SectJoinRequestBloc>(
    () => SectJoinRequestBloc(
      apiService: getIt<SectApiService>(),
      wsClient: getIt<WsClient>(),
    ),
  );
}

/// 注册技能模块
void _registerSkillModule() {
  getIt.registerLazySingleton<SkillApiService>(
    () => SkillApiService(getIt<ApiClient>()),
  );
}

/// 注册境界模块
void _registerRealmModule() {
  getIt.registerLazySingleton<RealmApiService>(
    () => RealmApiService(getIt<ApiClient>()),
  );

  getIt.registerFactory<RealmBloc>(
    () => RealmBloc(realmApiService: getIt<RealmApiService>()),
  );
}

/// 注册灵丹模块
void _registerPillModule() {
  getIt.registerLazySingleton<PillApiService>(
    () => PillApiService(getIt<ApiClient>()),
  );
}

/// 注册成就模块
void _registerAchievementModule() {
  getIt.registerLazySingleton<AchievementApiService>(
    () => AchievementApiService(getIt<ApiClient>()),
  );
}

/// 注册通知模块
void _registerNotificationModule() {
  getIt.registerLazySingleton<NotificationApiService>(
    () => NotificationApiService(getIt<ApiClient>()),
  );

  getIt.registerFactory<NotificationBloc>(
    () => NotificationBloc(
      apiService: getIt<NotificationApiService>(),
      wsClient: getIt<WsClient>(),
    ),
  );
}

/// 注册道友动态模块
void _registerMomentsModule() {
  getIt.registerFactory<MomentsBloc>(
    () => MomentsBloc(
      apiService: getIt<MomentsApiService>(),
      wsClient: getIt<WsClient>(),
    ),
  );
}

/// 注册聊天模块
void _registerChatModule() {
  getIt.registerLazySingleton<ChatApiService>(
    () => ChatApiService(getIt<ApiClient>()),
  );

  getIt.registerFactory<ChatListBloc>(
    () => ChatListBloc(
      apiService: getIt<ChatApiService>(),
      wsClient: getIt<WsClient>(),
    ),
  );

  getIt.registerFactory<ChatDetailBloc>(
    () => ChatDetailBloc(
      apiService: getIt<ChatApiService>(),
      wsClient: getIt<WsClient>(),
    ),
  );
}

/// 注册好友模块
void _registerFriendModule() {
  getIt.registerLazySingleton<FriendApiService>(
    () => FriendApiService(getIt<ApiClient>()),
  );

  getIt.registerFactory<FriendBloc>(
    () => FriendBloc(friendApiService: getIt<FriendApiService>()),
  );
}

/// 注册物品模块
void _registerItemModule() {
  getIt.registerLazySingleton<ItemApiService>(
    () => ItemApiService(getIt<ApiClient>()),
  );
}

/// 注册天劫模块
void _registerHeavenTrialModule() {
  getIt.registerLazySingleton<HeavenTrialApiService>(
    () => HeavenTrialApiService(getIt<ApiClient>()),
  );

  getIt.registerFactory<HeavenTrialBloc>(
    () => HeavenTrialBloc(trialApiService: getIt<HeavenTrialApiService>()),
  );
}

/// 注册任务模块
void _registerTaskModule() {
  getIt.registerLazySingleton<TaskApiService>(
    () => TaskApiService(getIt<ApiClient>()),
  );
}

/// 注册VIP模块
void _registerVipModule() {
  getIt.registerLazySingleton<VipApiService>(
    () => VipApiService(getIt<ApiClient>()),
  );

  getIt.registerFactory<VipBloc>(
    () => VipBloc(getIt<VipApiService>()),
  );
}
/// 注册设置模块
void _registerSettingsModule() {
  getIt.registerLazySingleton<SettingsApiService>(
    () => SettingsApiService(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<GdprService>(
    () => GdprService(getIt<ApiClient>()),
  );
}

/// 注册推送模块（T5）
void _registerPushModule() {
  getIt.registerLazySingleton<PushApiService>(
    () => PushApiService(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<PushService>(
    () => PushService(getIt<PushApiService>()),
  );
}

/// 注册武侠境界模块（Phase 3.1）
void _registerWuxingRealmModule() {
  getIt.registerLazySingleton<WuxingRealmApiService>(
    () => WuxingRealmApiService(getIt<ApiClient>()),
  );
  getIt.registerFactory<WuxingRealmBloc>(
    () => WuxingRealmBloc(apiService: getIt<WuxingRealmApiService>()),
  );
}

/// 注册江湖模块（Phase 1）
void _registerJianghuModule() {
  getIt.registerLazySingleton<JianghuApiService>(
    () => JianghuApiService(getIt<ApiClient>()),
  );
  getIt.registerFactory<JianghuBloc>(
    () => JianghuBloc(apiService: getIt<JianghuApiService>()),
  );
}

/// 注册剧情模块（Phase 3.3）
void _registerStoryModule() {
  getIt.registerLazySingleton<StoryApiService>(
    () => StoryApiService(getIt<ApiClient>()),
  );
  getIt.registerFactory<StoryBloc>(
    () => StoryBloc(apiService: getIt<StoryApiService>()),
  );
}

/// 注册图鉴模块（Phase 2）
void _registerCodexModule() {
  getIt.registerLazySingleton<CodexApiService>(
    () => CodexApiService(getIt<ApiClient>()),
  );
  getIt.registerFactory<CodexBloc>(
    () => CodexBloc(apiService: getIt<CodexApiService>()),
  );
}
