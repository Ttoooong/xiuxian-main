import 'package:equatable/equatable.dart';

import '../../data/models/user_model.dart';

/// 认证事件基类
abstract class AuthEvent extends Equatable {
  const AuthEvent();

  @override
  List<Object?> get props => [];
}

/// 检查认证状态
class CheckAuthStatus extends AuthEvent {
  const CheckAuthStatus();
}

/// 发送验证码
class SendSmsCode extends AuthEvent {
  final String phone;

  const SendSmsCode(this.phone);

  @override
  List<Object?> get props => [phone];
}

/// 登录
class Login extends AuthEvent {
  final String phone;
  final String password;

  const Login({
    required this.phone,
    required this.password,
  });

  @override
  List<Object?> get props => [phone, password];
}

/// 注册
class Register extends AuthEvent {
  final String phone;
  final String password;
  final String code;
  final String? nickname;

  const Register({
    required this.phone,
    required this.password,
    required this.code,
    this.nickname,
  });

  @override
  List<Object?> get props => [phone, password, code, nickname];
}

/// 退出登录
class Logout extends AuthEvent {
  const Logout();
}

/// 获取用户信息
class GetProfile extends AuthEvent {
  const GetProfile();
}

/// 更新用户信息
class UpdateProfile extends AuthEvent {
  final String? nickname;
  final String? avatar;

  const UpdateProfile({
    this.nickname,
    this.avatar,
  });

  @override
  List<Object?> get props => [nickname, avatar];
}

/// 重置状态
class ResetAuthStatus extends AuthEvent {
  const ResetAuthStatus();
}
