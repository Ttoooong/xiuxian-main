import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:go_router/go_router.dart';

import 'core/config/game_config_service.dart';
import 'core/di/injection.dart';
import 'core/network/ws_client.dart';
import 'core/push/push_service.dart';
import 'core/router/app_router.dart';
import 'core/storage/message_cache.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_cubit.dart';
import 'core/theme/text_scale_cubit.dart';
import 'core/visual/visual.dart';
import 'features/auth/presentation/bloc/auth_bloc.dart';
import 'features/auth/presentation/bloc/auth_event.dart';
import 'features/auth/presentation/bloc/auth_state.dart';
import 'features/health/data/services/auto_sync_service.dart';
import 'features/notification/presentation/widgets/notification_toast_listener.dart';
import 'l10n/app_localizations.dart';
import 'l10n/translations.dart';

/// T0.2.5: App 生命周期 → flush Hive
class _AppLifecycleHandler extends WidgetsBindingObserver {
  static _AppLifecycleHandler? _instance;

  _AppLifecycleHandler._() {
    _instance = this;
  }

  factory _AppLifecycleHandler() {
    _instance ??= _AppLifecycleHandler._();
    return _instance!;
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused || state == AppLifecycleState.inactive) {
      getIt<WsClient>().onAppPaused();
    }
  }
}

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final startupWatch = Stopwatch()..start();

  // 全局错误边界：widget构建异常时显示友好提示而非红屏
  ErrorWidget.builder = (FlutterErrorDetails details) {
    return Scaffold(
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.error_outline, size: 48, color: Colors.grey),
            const SizedBox(height: 16),
            Text(t('common.page_load_error'),
                style: const TextStyle(color: Colors.grey)),
          ],
        ),
      ),
    );
  };

  // 初始化依赖注入
  await configureDependencies();

  // T5：初始化 Firebase + 注册 FCM 后台消息处理器。
  // 未配置 google-services.json / GoogleService-Info.plist 时 gracefully 跳过，
  // 保证开发环境（无推送凭证）App 仍可正常启动。
  await _initFirebase();

  // 加载游戏配置
  await getIt<GameConfigService>().load();

  // 加载已保存的语言与主题
  await Translations.load();
  await getIt<ThemeCubit>().load();
  await getIt<TextScaleCubit>().load();

  // T0.2.5: 初始化本地消息缓存 + 注入到 WsClient
  await MessageCache.instance.init();
  WsClient.attachCache(MessageCache.instance);

  // T3.7: 加载"使用新版视觉图标"开关
  await VisualPreferences.load();

  // 初始化健康数据自动同步服务（监听 App 生命周期）
  getIt<AutoSyncService>().init();

  // 启动时间埋点：DI + 配置加载 + runApp 前
  final initMs = startupWatch.elapsedMilliseconds;
  debugPrint('[perf] startup.init=${initMs}ms');

  // 暴露给 widget 层读取 firstFrame 时间
  mainStartupWatch = startupWatch;

  runApp(const XiuxianHealthApp());
}

/// 全局启动表，供 _XiuxianHealthAppState 读取首帧时间
Stopwatch? mainStartupWatch;

/// T5：Firebase 是否成功初始化（无推送凭证时为 false，跳过 PushService）。
bool firebaseReady = false;

Future<void> _initFirebase() async {
  try {
    await Firebase.initializeApp();
    FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);
    firebaseReady = true;
    debugPrint('[push] Firebase initialized');
  } catch (e) {
    firebaseReady = false;
    debugPrint('[push] Firebase init skipped (no credentials?): $e');
  }
}

class XiuxianHealthApp extends StatefulWidget {
  const XiuxianHealthApp({super.key});

  @override
  State<XiuxianHealthApp> createState() => _XiuxianHealthAppState();
}

class _XiuxianHealthAppState extends State<XiuxianHealthApp> {
  late final AuthBloc _authBloc;
  late final GoRouter _router;
  late final ThemeCubit _themeCubit;
  late final TextScaleCubit _textScaleCubit;
  bool _splashDismissed = false;
  bool _introShown = false;

  @override
  void initState() {
    super.initState();
    _authBloc = getIt<AuthBloc>()..add(const CheckAuthStatus());
    _router = createRouter(_authBloc);
    _themeCubit = getIt<ThemeCubit>();
    _textScaleCubit = getIt<TextScaleCubit>();

    // 启动时间埋点：第一帧渲染前
    WidgetsBinding.instance.addPostFrameCallback((_) {
      debugPrint(
          '[perf] startup.firstFrame=${mainStartupWatch?.elapsedMilliseconds ?? -1}ms');
      // 首启飞剑 splash：仅冷启动展示一次，由 widget 自行 2.4s 后自走
      // 回调关闭，不阻塞底层路由。放在 addPostFrameCallback 是因为
      // Navigator 需要等 MaterialApp 完成首帧。
      if (mounted && !_introShown) {
        _introShown = true;
        unawaited(
          showFlyingSwordIntro(
            context,
            onComplete: () {
              if (mounted) Navigator.of(context).pop();
            },
          ),
        );
      }
    });

    // 监听认证状态，自动连接/断开 WS
    _authBloc.stream.listen((state) {
      if (state is AuthAuthenticated) {
        getIt<WsClient>().connect();
        // T5：登录后初始化推送并注册设备 token（Firebase 就绪时）
        if (firebaseReady) {
          unawaited(getIt<PushService>().init());
        }
      } else if (state is AuthUnauthenticated) {
        getIt<WsClient>().stop();
        // T5：登出注销设备 token，避免登出后仍被推送
        if (firebaseReady) {
          unawaited(getIt<PushService>().unregister());
        }
      }
    });

    // T0.2.5: 监听 App 生命周期，paused 时 flush 缓存
    WidgetsBinding.instance.addObserver(_AppLifecycleHandler());
  }

  @override
  void dispose() {
    final inst = _AppLifecycleHandler._instance;
    if (inst != null) WidgetsBinding.instance.removeObserver(inst);
    _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider<AuthBloc>.value(value: _authBloc),
        BlocProvider<ThemeCubit>.value(value: _themeCubit),
        BlocProvider<TextScaleCubit>.value(value: _textScaleCubit),
      ],
      child: BlocListener<AuthBloc, AuthState>(
        listener: (context, state) {
          if (state is AuthAuthenticated || state is AuthUnauthenticated) {
            if (!_splashDismissed) {
              _splashDismissed = true;
              _router.refresh();
            }
          }
        },
        child: ValueListenableBuilder<AppLocale>(
          valueListenable: Translations.notifier,
          builder: (context, locale, _) {
            return BlocBuilder<ThemeCubit, ThemeMode>(
              builder: (context, themeMode) {
                return MaterialApp.router(
                  title: t('common.app_name'),
                  debugShowCheckedModeBanner: false,
                  theme: AppTheme.light,
                  darkTheme: AppTheme.dark,
                  themeMode: themeMode,
                  locale: locale.toLocale(),
                  routerConfig: _router,
                  builder: (context, child) {
                    // T2.5: 大字体调试 — 在路由外层叠加 MediaQuery
                    // 一次设置，全局生效；不影响系统字体设置
                    return BlocBuilder<TextScaleCubit, double>(
                      builder: (context, scale) {
                        final mq = MediaQuery.of(context);
                        return MediaQuery(
                          data: mq.copyWith(
                            textScaler: TextScaler.linear(scale),
                          ),
                          child: NotificationToastListener(child: child!),
                        );
                      },
                    );
                  },
                  localizationsDelegates: const [
                    AppLocalizations.delegate,
                    GlobalMaterialLocalizations.delegate,
                    GlobalWidgetsLocalizations.delegate,
                    GlobalCupertinoLocalizations.delegate,
                  ],
                  supportedLocales: AppLocale.values
                      .map((l) => l.toLocale())
                      .toList(),
                );
              },
            );
          },
        ),
      ),
    );
  }
}

/// T0.2.5: App 生命周期 → flush Hive 结束
