import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// 安全存储服务
/// 
/// 用于存储敏感数据如 Token、用户信息等
class SecureStorage {
  static SecureStorage? _instance;
  late final FlutterSecureStorage _storage;

  SecureStorage._() {
    _storage = const FlutterSecureStorage(
      aOptions: AndroidOptions(
        encryptedSharedPreferences: true,
      ),
      iOptions: IOSOptions(
        accessibility: KeychainAccessibility.first_unlock_this_device,
      ),
    );
  }

  /// 获取单例实例
  static SecureStorage get instance {
    _instance ??= SecureStorage._();
    return _instance!;
  }

  // 存储键
  static const String _tokenKey = 'auth_token';
  static const String _refreshTokenKey = 'refresh_token';
  static const String _userIdKey = 'user_id';
  static const String _userPhoneKey = 'user_phone';
  static const String _userNicknameKey = 'user_nickname';

  /// 保存 Token
  Future<void> saveToken(String token) async {
    await _storage.write(key: _tokenKey, value: token);
  }

  /// 获取 Token
  Future<String?> getToken() async {
    return _storage.read(key: _tokenKey);
  }

  /// 保存刷新 Token
  Future<void> saveRefreshToken(String token) async {
    await _storage.write(key: _refreshTokenKey, value: token);
  }

  /// 获取刷新 Token
  Future<String?> getRefreshToken() async {
    return _storage.read(key: _refreshTokenKey);
  }

  /// 保存用户 ID
  Future<void> saveUserId(int userId) async {
    await _storage.write(key: _userIdKey, value: userId.toString());
  }

  /// 获取用户 ID
  Future<int?> getUserId() async {
    final value = await _storage.read(key: _userIdKey);
    return value != null ? int.tryParse(value) : null;
  }

  /// 保存用户手机号
  Future<void> saveUserPhone(String phone) async {
    await _storage.write(key: _userPhoneKey, value: phone);
  }

  /// 获取用户手机号
  Future<String?> getUserPhone() async {
    return _storage.read(key: _userPhoneKey);
  }

  /// 保存用户昵称
  Future<void> saveUserNickname(String nickname) async {
    await _storage.write(key: _userNicknameKey, value: nickname);
  }

  /// 获取用户昵称
  Future<String?> getUserNickname() async {
    return _storage.read(key: _userNicknameKey);
  }

  /// 清除所有数据
  Future<void> clearAll() async {
    await _storage.deleteAll();
  }

  /// 检查是否已登录
  Future<bool> isLoggedIn() async {
    final token = await getToken();
    return token != null && token.isNotEmpty;
  }

  /// 通用读取
  Future<String?> read(String key) => _storage.read(key: key);

  /// 通用写入
  Future<void> write(String key, String value) => _storage.write(key: key, value: value);

  /// 通用删除
  Future<void> delete(String key) => _storage.delete(key: key);
}
