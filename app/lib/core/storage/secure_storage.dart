import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Storage contract for sensitive data (token, user info).
///
/// Concrete implementations:
/// - [SecureStorage] — production, backed by flutter_secure_storage
/// - in-memory / fake for tests
abstract class SecureStorageInterface {
  Future<void> saveToken(String token);
  Future<String?> getToken();
  Future<void> saveRefreshToken(String token);
  Future<String?> getRefreshToken();
  Future<void> saveUserId(String userId);
  Future<String?> getUserId();
  Future<void> saveUserPhone(String phone);
  Future<String?> getUserPhone();
  Future<void> saveUserNickname(String nickname);
  Future<String?> getUserNickname();
  Future<void> clearAll();
  Future<bool> isLoggedIn();
  Future<String?> read(String key);
  Future<void> write(String key, String value);
  Future<void> delete(String key);
}

/// Secure storage service using flutter_secure_storage.
class SecureStorage implements SecureStorageInterface {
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

  /// Singleton accessor.
  static SecureStorage get instance {
    _instance ??= SecureStorage._();
    return _instance!;
  }

  static const String _tokenKey = 'auth_token';
  static const String _refreshTokenKey = 'refresh_token';
  static const String _userIdKey = 'user_id';
  static const String _userPhoneKey = 'user_phone';
  static const String _userNicknameKey = 'user_nickname';

  @override
  Future<void> saveToken(String token) async {
    await _storage.write(key: _tokenKey, value: token);
  }

  @override
  Future<String?> getToken() async {
    return _storage.read(key: _tokenKey);
  }

  @override
  Future<void> saveRefreshToken(String token) async {
    await _storage.write(key: _refreshTokenKey, value: token);
  }

  @override
  Future<String?> getRefreshToken() async {
    return _storage.read(key: _refreshTokenKey);
  }

  @override
  Future<void> saveUserId(String userId) async {
    await _storage.write(key: _userIdKey, value: userId);
  }

  @override
  Future<String?> getUserId() async {
    return _storage.read(key: _userIdKey);
  }

  @override
  Future<void> saveUserPhone(String phone) async {
    await _storage.write(key: _userPhoneKey, value: phone);
  }

  @override
  Future<String?> getUserPhone() async {
    return _storage.read(key: _userPhoneKey);
  }

  @override
  Future<void> saveUserNickname(String nickname) async {
    await _storage.write(key: _userNicknameKey, value: nickname);
  }

  @override
  Future<String?> getUserNickname() async {
    return _storage.read(key: _userNicknameKey);
  }

  @override
  Future<void> clearAll() async {
    await _storage.deleteAll();
  }

  @override
  Future<bool> isLoggedIn() async {
    final token = await getToken();
    return token != null && token.isNotEmpty;
  }

  @override
  Future<String?> read(String key) => _storage.read(key: key);

  @override
  Future<void> write(String key, String value) =>
      _storage.write(key: key, value: value);

  @override
  Future<void> delete(String key) => _storage.delete(key: key);
}
