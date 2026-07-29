import 'package:dartz/dartz.dart';

import '../../data/models/user_model.dart';

/// 认证仓库接口
/// 
/// 定义认证相关的所有操作
abstract class AuthRepository {
  /// 发送验证码
  Future<Either<AuthFailure, void>> sendSmsCode(String phone);

  /// 用户登录
  Future<Either<AuthFailure, LoginResponse>> login({
    required String phone,
    required String password,
  });

  /// 用户注册
  Future<Either<AuthFailure, LoginResponse>> register({
    required String phone,
    required String password,
    required String code,
    String? nickname,
  });

  /// 获取用户信息
  Future<Either<AuthFailure, UserModel>> getProfile();

  /// 更新用户信息
  Future<Either<AuthFailure, UserModel>> updateProfile({
    String? nickname,
    String? avatar,
  });

  /// 检查是否已登录
  Future<bool> isLoggedIn();

  /// 退出登录
  Future<void> logout();

  /// 获取当前用户
  Future<UserModel?> getCurrentUser();
}

/// 认证失败类型
class AuthFailure {
  final AuthFailureType type;
  final String message;

  const AuthFailure({
    required this.type,
    required this.message,
  });

  @override
  String toString() => message;
}

/// 认证失败类型枚举
enum AuthFailureType {
  network, // 网络错误
  server, // 服务器错误
  invalidCredentials, // 账号或密码错误
  invalidPhone, // 手机号格式错误
  invalidCode, // 验证码错误
  phoneNotRegistered, // 手机号未注册
  phoneAlreadyRegistered, // 手机号已注册
  tokenExpired, // Token 过期
  unauthorized, // 未授权
  unknown, // 未知错误
}
