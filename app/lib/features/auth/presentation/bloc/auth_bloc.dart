import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/models/user_model.dart';
import '../../domain/repositories/auth_repository.dart';
import 'auth_event.dart';
import 'auth_state.dart';

/// 认证 BLoC
class AuthBloc extends Bloc<AuthEvent, AuthState> {
  final AuthRepository _authRepository;

  AuthBloc({required AuthRepository authRepository})
      : _authRepository = authRepository,
        super(const AuthInitial()) {
    on<CheckAuthStatus>(_onCheckAuthStatus);
    on<SendSmsCode>(_onSendSmsCode);
    on<Login>(_onLogin);
    on<Register>(_onRegister);
    on<Logout>(_onLogout);
    on<GetProfile>(_onGetProfile);
    on<UpdateProfile>(_onUpdateProfile);
    on<ResetAuthStatus>(_onResetAuthStatus);
  }

  /// 检查认证状态
  Future<void> _onCheckAuthStatus(
    CheckAuthStatus event,
    Emitter<AuthState> emit,
  ) async {
    emit(const AuthChecking());

    try {
      final isLoggedIn = await _authRepository.isLoggedIn();
      if (isLoggedIn) {
        // 获取完整用户资料（而非仅本地缓存的 id/phone/nickname）
        final result = await _authRepository.getProfile();
        bool handled = false;
        result.fold(
          (failure) {
            // 标记需要回退到本地缓存
            handled = false;
          },
          (user) {
            emit(AuthAuthenticated(user));
            handled = true;
          },
        );
        if (!handled) {
          // 获取资料失败，尝试用本地缓存
          final user = await _authRepository.getCurrentUser();
          if (user != null) {
            emit(AuthAuthenticated(user));
          } else {
            emit(const AuthUnauthenticated());
          }
        }
      } else {
        emit(const AuthUnauthenticated());
      }
    } catch (e) {
      emit(const AuthUnauthenticated());
    }
  }

  /// 发送验证码
  Future<void> _onSendSmsCode(
    SendSmsCode event,
    Emitter<AuthState> emit,
  ) async {
    emit(const SmsCodeSending());

    final result = await _authRepository.sendSmsCode(event.phone);

    result.fold(
      (failure) => emit(AuthFailureState(failure.message)),
      (_) => emit(const SmsCodeSent()),
    );
  }

  /// 登录
  Future<void> _onLogin(
    Login event,
    Emitter<AuthState> emit,
  ) async {
    emit(const LoginInProgress());

    final result = await _authRepository.login(
      phone: event.phone,
      password: event.password,
    );

    result.fold(
      (failure) => emit(AuthFailureState(failure.message)),
      (response) {
        emit(LoginSuccess(response.user));
        emit(AuthAuthenticated(response.user));
      },
    );
  }

  /// 注册
  Future<void> _onRegister(
    Register event,
    Emitter<AuthState> emit,
  ) async {
    emit(const RegisterInProgress());

    final result = await _authRepository.register(
      phone: event.phone,
      password: event.password,
      code: event.code,
      nickname: event.nickname,
    );

    result.fold(
      (failure) => emit(AuthFailureState(failure.message)),
      (response) {
        emit(RegisterSuccess(response.user));
        emit(AuthAuthenticated(response.user));
      },
    );
  }

  /// 退出登录
  Future<void> _onLogout(
    Logout event,
    Emitter<AuthState> emit,
  ) async {
    emit(const LogoutInProgress());

    await _authRepository.logout();
    emit(const AuthUnauthenticated());
  }

  /// 获取用户信息
  Future<void> _onGetProfile(
    GetProfile event,
    Emitter<AuthState> emit,
  ) async {
    final currentState = state;
    UserModel? currentUser;
    if (currentState is AuthAuthenticated) {
      currentUser = currentState.user;
    }

    emit(ProfileLoading(currentUser: currentUser));

    final result = await _authRepository.getProfile();

    result.fold(
      (failure) => emit(AuthFailureState(failure.message)),
      (user) {
        emit(ProfileLoaded(user));
        emit(AuthAuthenticated(user));
      },
    );
  }

  /// 更新用户信息
  Future<void> _onUpdateProfile(
    UpdateProfile event,
    Emitter<AuthState> emit,
  ) async {
    final currentState = state;
    if (currentState is! AuthAuthenticated) return;

    emit(ProfileLoading(currentUser: currentState.user));

    final result = await _authRepository.updateProfile(
      nickname: event.nickname,
      avatar: event.avatar,
    );

    result.fold(
      (failure) => emit(AuthFailureState(failure.message)),
      (user) {
        emit(ProfileLoaded(user));
        emit(AuthAuthenticated(user));
      },
    );
  }

  /// 重置状态
  void _onResetAuthStatus(
    ResetAuthStatus event,
    Emitter<AuthState> emit,
  ) {
    emit(const AuthInitial());
  }
}
