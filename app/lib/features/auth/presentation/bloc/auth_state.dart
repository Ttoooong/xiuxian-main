import 'package:equatable/equatable.dart';

import '../../data/models/user_model.dart';

/// 认证状态基类
abstract class AuthState extends Equatable {
  const AuthState();

  @override
  List<Object?> get props => [];
}

/// 初始状态
class AuthInitial extends AuthState {
  const AuthInitial();
}

/// 检查认证状态中
class AuthChecking extends AuthState {
  const AuthChecking();
}

/// 已认证（已登录）
class AuthAuthenticated extends AuthState {
  final UserModel user;

  const AuthAuthenticated(this.user);

  @override
  List<Object?> get props => [user];
}

/// 未认证（未登录）
class AuthUnauthenticated extends AuthState {
  const AuthUnauthenticated();
}

/// 发送验证码中
class SmsCodeSending extends AuthState {
  const SmsCodeSending();
}

/// 验证码已发送
class SmsCodeSent extends AuthState {
  const SmsCodeSent();
}

/// 登录中
class LoginInProgress extends AuthState {
  const LoginInProgress();
}

/// 登录成功
class LoginSuccess extends AuthState {
  final UserModel user;

  const LoginSuccess(this.user);

  @override
  List<Object?> get props => [user];
}

/// 注册中
class RegisterInProgress extends AuthState {
  const RegisterInProgress();
}

/// 注册成功
class RegisterSuccess extends AuthState {
  final UserModel user;

  const RegisterSuccess(this.user);

  @override
  List<Object?> get props => [user];
}

/// 退出登录中
class LogoutInProgress extends AuthState {
  const LogoutInProgress();
}

/// 认证失败
class AuthFailureState extends AuthState {
  final String message;

  const AuthFailureState(this.message);

  @override
  List<Object?> get props => [message];
}

/// 获取用户信息中
class ProfileLoading extends AuthState {
  final UserModel? currentUser;

  const ProfileLoading({this.currentUser});

  @override
  List<Object?> get props => [currentUser];
}

/// 用户信息加载完成
class ProfileLoaded extends AuthState {
  final UserModel user;

  const ProfileLoaded(this.user);

  @override
  List<Object?> get props => [user];
}
