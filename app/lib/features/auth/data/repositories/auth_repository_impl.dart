import 'package:dartz/dartz.dart';
import 'package:dio/dio.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/storage/secure_storage.dart';
import '../models/user_model.dart';
import '../../domain/repositories/auth_repository.dart';

/// 认证仓库实现
class AuthRepositoryImpl implements AuthRepository {
  final ApiClient _apiClient;
  final SecureStorageInterface _secureStorage;

  AuthRepositoryImpl({
    required ApiClient apiClient,
    required SecureStorageInterface secureStorage,
  })  : _apiClient = apiClient,
        _secureStorage = secureStorage;

  @override
  Future<Either<AuthFailure, void>> sendSmsCode(String phone) async {
    if (!_isValidPhone(phone)) {
      return const Left(AuthFailure(
        type: AuthFailureType.invalidPhone,
        message: '请输入正确的手机号',
      ));
    }

    try {
      await _apiClient.post(ApiConstants.sendSms, data: {'phone': phone});
      return const Right(null);
    } on DioException catch (e) {
      return Left(_handleDioError(e));
    } catch (e) {
      return Left(AuthFailure(
        type: AuthFailureType.unknown,
        message: '发送验证码失败：$e',
      ));
    }
  }

  @override
  Future<Either<AuthFailure, LoginResponse>> login({
    required String phone,
    required String password,
  }) async {
    if (!_isValidPhone(phone)) {
      return const Left(AuthFailure(
        type: AuthFailureType.invalidPhone,
        message: '请输入正确的手机号',
      ));
    }

    if (password.length < 6) {
      return const Left(AuthFailure(
        type: AuthFailureType.invalidCredentials,
        message: '密码长度至少6位',
      ));
    }

    try {
      final response = await _apiClient.post(
        ApiConstants.login,
        data: {'phone': phone, 'password': password},
      );

      final data = response.data['data'] as Map<String, dynamic>;
      final loginResponse = LoginResponse.fromJson(data);

      // 保存 Token 和用户信息
      await _secureStorage.saveToken(loginResponse.token);
      if (loginResponse.refreshToken != null) {
        await _secureStorage.saveRefreshToken(loginResponse.refreshToken!);
      }
      await _secureStorage.saveUserId(loginResponse.user.id);
      await _secureStorage.saveUserPhone(loginResponse.user.phone);
      await _secureStorage.saveUserNickname(loginResponse.user.nickname);

      return Right(loginResponse);
    } on DioException catch (e) {
      return Left(_handleDioError(e));
    } catch (e) {
      return Left(AuthFailure(
        type: AuthFailureType.unknown,
        message: '登录失败：$e',
      ));
    }
  }

  @override
  Future<Either<AuthFailure, LoginResponse>> register({
    required String phone,
    required String password,
    required String code,
    String? nickname,
  }) async {
    if (!_isValidPhone(phone)) {
      return const Left(AuthFailure(
        type: AuthFailureType.invalidPhone,
        message: '请输入正确的手机号',
      ));
    }

    if (password.length < 6) {
      return const Left(AuthFailure(
        type: AuthFailureType.invalidCredentials,
        message: '密码长度至少6位',
      ));
    }

    if (code.length != 6) {
      return const Left(AuthFailure(
        type: AuthFailureType.invalidCode,
        message: '请输入6位验证码',
      ));
    }

    try {
      final response = await _apiClient.post(
        ApiConstants.register,
        data: {
          'phone': phone,
          'password': password,
          'code': code,
          if (nickname != null && nickname.isNotEmpty) 'nickname': nickname,
        },
      );

      final data = response.data['data'] as Map<String, dynamic>;
      final loginResponse = LoginResponse.fromJson(data);

      // 保存 Token 和用户信息
      await _secureStorage.saveToken(loginResponse.token);
      if (loginResponse.refreshToken != null) {
        await _secureStorage.saveRefreshToken(loginResponse.refreshToken!);
      }
      await _secureStorage.saveUserId(loginResponse.user.id);
      await _secureStorage.saveUserPhone(loginResponse.user.phone);
      await _secureStorage.saveUserNickname(loginResponse.user.nickname);

      return Right(loginResponse);
    } on DioException catch (e) {
      return Left(_handleDioError(e));
    } catch (e) {
      return Left(AuthFailure(
        type: AuthFailureType.unknown,
        message: '注册失败：$e',
      ));
    }
  }

  @override
  Future<Either<AuthFailure, UserModel>> getProfile() async {
    try {
      final response = await _apiClient.get(ApiConstants.profile);
      final data = response.data['data'] as Map<String, dynamic>;
      return Right(UserModel.fromJson(data));
    } on DioException catch (e) {
      return Left(_handleDioError(e));
    } catch (e) {
      return Left(AuthFailure(
        type: AuthFailureType.unknown,
        message: '获取用户信息失败：$e',
      ));
    }
  }

  @override
  Future<Either<AuthFailure, UserModel>> updateProfile({
    String? nickname,
    String? avatar,
  }) async {
    try {
      final response = await _apiClient.put(
        ApiConstants.profile,
        data: {
          if (nickname != null) 'nickname': nickname,
          if (avatar != null) 'avatar': avatar,
        },
      );

      final data = response.data['data'] as Map<String, dynamic>;
      final user = UserModel.fromJson(data);

      // 更新本地存储
      if (nickname != null) {
        await _secureStorage.saveUserNickname(nickname);
      }

      return Right(user);
    } on DioException catch (e) {
      return Left(_handleDioError(e));
    } catch (e) {
      return Left(AuthFailure(
        type: AuthFailureType.unknown,
        message: '更新用户信息失败：$e',
      ));
    }
  }

  @override
  Future<bool> isLoggedIn() async {
    return _secureStorage.isLoggedIn();
  }

  @override
  Future<void> logout() async {
    try {
      await _apiClient.post(ApiConstants.logout);
    } catch (_) {
      // 即使服务端退出失败，也清除本地数据
    }
    await _secureStorage.clearAll();
    final prefs = await SharedPreferences.getInstance();
    await prefs.clear();
  }

  @override
  Future<UserModel?> getCurrentUser() async {
    final id = await _secureStorage.getUserId();
    final phone = await _secureStorage.getUserPhone();
    final nickname = await _secureStorage.getUserNickname();

    if (id == null || phone == null) return null;

    return UserModel(
      id: id,
      phone: phone,
      nickname: nickname ?? '',
    );
  }

  /// 验证手机号格式
  bool _isValidPhone(String phone) {
    return RegExp(r'^1[3-9]\d{9}$').hasMatch(phone);
  }

  /// 处理 Dio 错误
  AuthFailure _handleDioError(DioException e) {
    if (e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.sendTimeout ||
        e.type == DioExceptionType.receiveTimeout ||
        e.type == DioExceptionType.connectionError) {
      return const AuthFailure(
        type: AuthFailureType.network,
        message: '网络连接失败，请检查网络设置',
      );
    }

    final response = e.response?.data;
    if (response != null && response is Map<String, dynamic>) {
      final code = response['code'] as int?;
      final message = response['message'] as String? ?? '请求失败';

      switch (code) {
        case 1001:
          return AuthFailure(type: AuthFailureType.invalidCode, message: message);
        case 1002:
          return AuthFailure(type: AuthFailureType.invalidCredentials, message: message);
        case 1003:
          return AuthFailure(type: AuthFailureType.phoneNotRegistered, message: message);
        case 1004:
          return AuthFailure(type: AuthFailureType.phoneAlreadyRegistered, message: message);
        case 401:
          return AuthFailure(type: AuthFailureType.tokenExpired, message: message);
        default:
          return AuthFailure(type: AuthFailureType.server, message: message);
      }
    }

    return AuthFailure(
      type: AuthFailureType.unknown,
      message: e.message ?? '请求失败',
    );
  }
}
