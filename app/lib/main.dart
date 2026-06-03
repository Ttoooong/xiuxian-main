import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:go_router/go_router.dart';

import 'core/config/game_config_service.dart';
import 'core/di/injection.dart';
import 'core/router/app_router.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/presentation/bloc/auth_bloc.dart';
import 'features/auth/presentation/bloc/auth_event.dart';
import 'features/auth/presentation/bloc/auth_state.dart';
import 'features/health/data/services/auto_sync_service.dart';
import 'l10n/app_localizations.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // 全局错误边界：widget构建异常时显示友好提示而非红屏
  ErrorWidget.builder = (FlutterErrorDetails details) {
    return Scaffold(
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.error_outline, size: 48, color: Colors.grey),
            const SizedBox(height: 16),
            const Text('页面加载出错', style: TextStyle(color: Colors.grey)),
          ],
        ),
      ),
    );
  };

  // 初始化依赖注入
  await configureDependencies();

  // 加载游戏配置
  await getIt<GameConfigService>().load();

  // 初始化健康数据自动同步服务（监听 App 生命周期）
  getIt<AutoSyncService>().init();

  runApp(const XiuxianHealthApp());
}

class XiuxianHealthApp extends StatefulWidget {
  const XiuxianHealthApp({super.key});

  @override
  State<XiuxianHealthApp> createState() => _XiuxianHealthAppState();
}

class _XiuxianHealthAppState extends State<XiuxianHealthApp> {
  late final AuthBloc _authBloc;
  late final GoRouter _router;
  bool _splashDismissed = false;

  @override
  void initState() {
    super.initState();
    _authBloc = getIt<AuthBloc>()..add(const CheckAuthStatus());
    _router = createRouter(_authBloc);
  }

  @override
  void dispose() {
    _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider<AuthBloc>.value(
      value: _authBloc,
      child: BlocListener<AuthBloc, AuthState>(
        listener: (context, state) {
          if (state is AuthAuthenticated || state is AuthUnauthenticated) {
            if (!_splashDismissed) {
              _splashDismissed = true;
              // Auth state changed — GoRouter's redirect handles navigation.
              // If router hasn't finished its initial redirect yet, nudge it.
              _router.refresh();
            }
          }
        },
        child: MaterialApp.router(
          title: '修仙养生录',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.light,
          darkTheme: AppTheme.dark,
          themeMode: ThemeMode.system,

          // 路由
          routerConfig: _router,

          // 国际化
          localizationsDelegates: const [
            AppLocalizations.delegate,
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          supportedLocales: const [
            Locale('zh', 'CN'),
            Locale('en', 'US'),
          ],
        ),
      ),
    );
  }
}
