import 'package:get_it/get_it.dart';

import '../constants/api_constants.dart';
import '../config/game_config_service.dart';
import '../network/api_client.dart';
import '../storage/secure_storage.dart';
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

/// 全局服务定位器
final getIt = GetIt.instance;

/// 配置依赖注入
Future<void> configureDependencies() async {
  // 核心服务
  _registerCoreServices();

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
}

/// 注册聊天模块
void _registerChatModule() {
  getIt.registerLazySingleton<ChatApiService>(
    () => ChatApiService(getIt<ApiClient>()),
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

/// 注册设置模块
void _registerSettingsModule() {
  getIt.registerLazySingleton<SettingsApiService>(
    () => SettingsApiService(getIt<ApiClient>()),
  );
}
