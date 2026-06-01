import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:pretty_dio_logger/pretty_dio_logger.dart';

import '../constants/api_constants.dart';
import '../storage/secure_storage.dart';

/// API 客户端
/// 
/// 基于 Dio 封装的 HTTP 客户端，支持：
/// - 自动添加 Token
/// - Token 过期自动刷新
/// - 统一错误处理
/// - 请求日志
class ApiClient {
  late final Dio _dio;
  final SecureStorage _secureStorage;

  ApiClient({required SecureStorage secureStorage}) : _secureStorage = secureStorage {
    _dio = Dio(
      BaseOptions(
        baseUrl: ApiConstants.baseUrl,
        connectTimeout: const Duration(milliseconds: ApiConstants.connectTimeout),
        receiveTimeout: const Duration(milliseconds: ApiConstants.receiveTimeout),
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      ),
    );

    // 添加拦截器
    _dio.interceptors.addAll([
      _AuthInterceptor(secureStorage: _secureStorage, dio: _dio),
      if (kDebugMode) _createLogger(),
    ]);
  }

  /// 创建日志拦截器
  PrettyDioLogger _createLogger() {
    return PrettyDioLogger(
      requestHeader: true,
      requestBody: true,
      responseHeader: false,
      responseBody: true,
      error: true,
      compact: true,
      maxWidth: 90,
    );
  }

  /// GET 请求
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) async {
    return _dio.get<T>(path, queryParameters: queryParameters, options: options);
  }

  /// POST 请求
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) async {
    return _dio.post<T>(path, data: data, queryParameters: queryParameters, options: options);
  }

  /// PUT 请求
  Future<Response<T>> put<T>(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) async {
    return _dio.put<T>(path, data: data, queryParameters: queryParameters, options: options);
  }

  /// PATCH 请求
  Future<Response<T>> patch<T>(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) async {
    return _dio.patch<T>(path, data: data, queryParameters: queryParameters, options: options);
  }

  /// DELETE 请求
  Future<Response<T>> delete<T>(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) async {
    return _dio.delete<T>(path, data: data, queryParameters: queryParameters, options: options);
  }
}

/// 认证拦截器
///
/// 自动添加 Token 到请求头，处理 Token 过期刷新（带互斥锁）
class _AuthInterceptor extends Interceptor {
  final SecureStorage _secureStorage;
  final Dio _dio;

  // 刷新锁：防止多个401同时触发刷新
  static Completer<void>? _refreshCompleter;

  _AuthInterceptor({
    required SecureStorage secureStorage,
    required Dio dio,
  })  : _secureStorage = secureStorage,
        _dio = dio;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    // 登录、注册接口不需要 Token
    final isAuthPath = options.path.contains('/auth/login') ||
        options.path.contains('/auth/register') ||
        options.path.contains('/auth/sms');

    if (!isAuthPath) {
      final token = await _secureStorage.getToken();
      if (token != null) {
        options.headers['Authorization'] = 'Bearer $token';
      }
    }

    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    // Token 过期，尝试刷新
    if (err.response?.statusCode == 401) {
      // 如果已有刷新请求在进行中，等待其完成
      if (_refreshCompleter != null) {
        try {
          await _refreshCompleter!.future;
          final newToken = await _secureStorage.getToken();
          if (newToken != null) {
            err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
            final retryResponse = await _dio.fetch(err.requestOptions);
            handler.resolve(retryResponse);
            return;
          }
        } catch (_) {
          // 刷新失败，继续走下面的逻辑
        }
      }

      final refreshToken = await _secureStorage.getRefreshToken();
      if (refreshToken != null) {
        // 创建刷新锁
        _refreshCompleter = Completer<void>();
        try {
          final response = await _dio.post(
            ApiConstants.refreshToken,
            data: {'refreshToken': refreshToken},
          );

          if (response.statusCode == 200 && response.data['code'] == 0) {
            final data = response.data['data'];
            final newToken = data['token'] as String;
            final newRefreshToken = data['refreshToken'] as String?;

            await _secureStorage.saveToken(newToken);
            if (newRefreshToken != null) {
              await _secureStorage.saveRefreshToken(newRefreshToken);
            }

            _refreshCompleter!.complete();

            // 重试原请求
            err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
            final retryResponse = await _dio.fetch(err.requestOptions);
            handler.resolve(retryResponse);
            return;
          }
        } catch (e) {
          if (!_refreshCompleter!.isCompleted) {
            _refreshCompleter!.completeError(e);
          }
        } finally {
          _refreshCompleter = null;
        }
      }

      // 刷新失败，清除 Token
      await _secureStorage.clearAll();
    }

    handler.next(err);
  }
}

/// API 错误
class ApiException implements Exception {
  final int code;
  final String message;

  ApiException({required this.code, required this.message});

  factory ApiException.fromResponse(Map<String, dynamic> response) {
    return ApiException(
      code: response['code'] ?? -1,
      message: response['message'] ?? '未知错误',
    );
  }

  @override
  String toString() => 'ApiException: [$code] $message';
}
