import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:xiuxian_app/core/network/api_client.dart';
import 'package:xiuxian_app/core/storage/secure_storage.dart';
import 'package:xiuxian_app/features/auth/data/models/user_model.dart';
import 'package:xiuxian_app/features/auth/data/repositories/auth_repository_impl.dart';
import 'package:xiuxian_app/features/auth/domain/repositories/auth_repository.dart';

/// Minimal ApiClient subclass that returns canned responses and never
/// touches the real Dio stack.
class FakeApiClient extends ApiClient {
  FakeApiClient(SecureStorageInterface s) : super(secureStorage: s);

  Future<Response<dynamic>> Function(String path, {dynamic data})? onPost;
  Future<Response<dynamic>> Function(String path)? onGet;
  Future<Response<dynamic>> Function(String path, {dynamic data})? onPut;
  Future<Response<dynamic>> Function(String path)? onDelete;

  Response<dynamic> _resp(Map<String, dynamic>? data, {int code = 200, String msg = 'ok'}) {
    return Response<dynamic>(
      requestOptions: RequestOptions(path: '/x'),
      statusCode: code,
      data: {
        'code': 0,
        'message': msg,
        if (data != null) 'data': data,
      },
    );
  }

  Response<dynamic> errorResp(int code, String message) {
    return Response<dynamic>(
      requestOptions: RequestOptions(path: '/x'),
      statusCode: code,
      data: {'code': code, 'message': message},
    );
  }

  @override
  Future<Response<T>> post<T>(String path, {dynamic data, Map<String, dynamic>? queryParameters, Options? options}) async {
    final handler = onPost;
    if (handler == null) return _resp(null) as Response<T>;
    final r = await handler(path, data: data);
    return r as Response<T>;
  }

  @override
  Future<Response<T>> get<T>(String path, {Map<String, dynamic>? queryParameters, Options? options}) async {
    final handler = onGet;
    if (handler == null) return _resp(null) as Response<T>;
    final r = await handler(path);
    return r as Response<T>;
  }

  @override
  Future<Response<T>> put<T>(String path, {dynamic data, Map<String, dynamic>? queryParameters, Options? options}) async {
    final handler = onPut;
    if (handler == null) return _resp(null) as Response<T>;
    final r = await handler(path, data: data);
    return r as Response<T>;
  }

  @override
  Future<Response<T>> delete<T>(String path, {dynamic data, Map<String, dynamic>? queryParameters, Options? options}) async {
    final handler = onDelete;
    if (handler == null) return _resp(null) as Response<T>;
    final r = await handler(path);
    return r as Response<T>;
  }
}

class InMemorySecureStorage implements SecureStorageInterface {
  final Map<String, String> store = {};

  @override
  Future<void> saveToken(String t) async => store['auth_token'] = t;
  @override
  Future<String?> getToken() async => store['auth_token'];
  @override
  Future<void> saveRefreshToken(String t) async => store['refresh_token'] = t;
  @override
  Future<String?> getRefreshToken() async => store['refresh_token'];
  @override
  Future<void> saveUserId(String id) async => store['user_id'] = id;
  @override
  Future<String?> getUserId() async => store['user_id'];
  @override
  Future<void> saveUserPhone(String p) async => store['user_phone'] = p;
  @override
  Future<String?> getUserPhone() async => store['user_phone'];
  @override
  Future<void> saveUserNickname(String n) async => store['user_nickname'] = n;
  @override
  Future<String?> getUserNickname() async => store['user_nickname'];
  @override
  Future<void> clearAll() async => store.clear();
  @override
  Future<bool> isLoggedIn() async {
    final t = store['auth_token'];
    return t != null && t.isNotEmpty;
  }

  @override
  Future<String?> read(String key) async => store[key];
  @override
  Future<void> write(String key, String value) async => store[key] = value;
  @override
  Future<void> delete(String key) async => store.remove(key);
}

void main() {
  late InMemorySecureStorage storage;
  late FakeApiClient api;
  late AuthRepositoryImpl repo;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    storage = InMemorySecureStorage();
    api = FakeApiClient(storage);
    repo = AuthRepositoryImpl(
      apiClient: api,
      secureStorage: storage,
    );
  });

  Map<String, dynamic> userJson(int id, {String phone = '13800138000', String nickname = 'tester'}) => {
        'id': id,
        'phone': phone,
        'nickname': nickname,
        'level': 1,
        'totalQi': 0,
        'dailyQi': 0,
        'totalSteps': 0,
        'dailySteps': 0,
        'streak': 0,
        'consecutiveCheckIn': 0,
        'createdAt': '2024-01-01T00:00:00Z',
      };

  Map<String, dynamic> loginData(int id, {String token = 'tkn123'}) => {
        'token': token,
        'refreshToken': 'rtkn123',
        'user': userJson(id),
      };

  group('sendSmsCode', () {
    test('rejects bad phone format', () async {
      final result = await repo.sendSmsCode('not-a-phone');
      AuthFailure? f;
      result.fold((l) => f = l, (_) {});
      expect(f, isNotNull);
      expect(f!.type, AuthFailureType.invalidPhone);
    });

    test('calls API on valid phone', () async {
      var called = false;
      api.onPost = (_, {data}) async {
        called = true;
        expect(data['phone'], '13800138000');
        return api._resp(null);
      };
      final result = await repo.sendSmsCode('13800138000');
      expect(called, isTrue);
      bool isRight = false;
      result.fold((_) {}, (_) => isRight = true);
      expect(isRight, isTrue);
    });
  });

  group('login', () {
    test('rejects bad phone', () async {
      final result = await repo.login(phone: 'x', password: '123456');
      AuthFailure? f;
      result.fold((l) => f = l, (_) {});
      expect(f, isNotNull);
      expect(f!.type, AuthFailureType.invalidPhone);
    });

    test('rejects short password', () async {
      final result = await repo.login(phone: '13800138000', password: '123');
      AuthFailure? f;
      result.fold((l) => f = l, (_) {});
      expect(f, isNotNull);
      expect(f!.type, AuthFailureType.invalidCredentials);
    });

    test('saves tokens and user info on success', () async {
      api.onPost = (_, {data}) async {
        return api._resp(loginData(42, token: 'tok-abc'));
      };
      LoginResponse? captured;
      final result = await repo.login(phone: '13800138000', password: 'secret');
      result.fold(
        (_) => fail('expected Right'),
        (r) => captured = r,
      );
      expect(captured, isNotNull);
      expect(await storage.getToken(), 'tok-abc');
      expect(await storage.getUserId(), '42');
    });

    test('maps 401 Dio response to tokenExpired', () async {
      api.onPost = (_, {data}) async {
        throw DioException(
          requestOptions: RequestOptions(path: '/auth/login'),
          response: api.errorResp(401, 'expired'),
          type: DioExceptionType.badResponse,
        );
      };
      AuthFailure? f;
      final result = await repo.login(phone: '13800138000', password: 'secret');
      result.fold((l) => f = l, (_) {});
      expect(f, isNotNull);
      expect(f!.type, AuthFailureType.tokenExpired);
    });
  });

  group('register', () {
    test('requires 6-digit code', () async {
      AuthFailure? f;
      final result = await repo.register(
        phone: '13800138000',
        password: 'secret',
        code: '12345',
      );
      result.fold((l) => f = l, (_) {});
      expect(f, isNotNull);
      expect(f!.type, AuthFailureType.invalidCode);
    });

    test('passes payload through to API', () async {
      String? capturedCode;
      api.onPost = (_, {data}) async {
        capturedCode = data['code'];
        return api._resp(loginData(7));
      };
      await repo.register(
        phone: '13800138000',
        password: 'secret',
        code: '123456',
        nickname: '花千骨',
      );
      expect(capturedCode, '123456');
    });
  });

  group('getProfile / updateProfile', () {
    test('returns parsed user on getProfile', () async {
      api.onGet = (_) async => api._resp(userJson(99, nickname: '张三'));
      UserModel? user;
      final result = await repo.getProfile();
      result.fold(
        (_) => fail('expected Right'),
        (u) => user = u,
      );
      expect(user, isNotNull);
      expect(user!.nickname, '张三');
    });

    test('updateProfile sends partial body', () async {
      Map<String, dynamic>? body;
      api.onPut = (_, {data}) async {
        body = data;
        return api._resp(userJson(1, nickname: '改名后'));
      };
      final result = await repo.updateProfile(nickname: '改名后');
      bool isRight = false;
      result.fold((_) {}, (_) => isRight = true);
      expect(isRight, isTrue);
      expect(body!['nickname'], '改名后');
      expect(body!.containsKey('avatar'), isFalse);
    });
  });

  group('logout / getCurrentUser', () {
    test('logout clears local state even if API fails', () async {
      await storage.saveToken('keep');
      api.onPost = (_, {data}) async {
        throw Exception('network down');
      };
      await repo.logout();
      expect(await storage.isLoggedIn(), isFalse);
    });

    test('getCurrentUser returns null when storage empty', () async {
      final u = await repo.getCurrentUser();
      expect(u, isNull);
    });

    test('getCurrentUser returns user when id+phone stored', () async {
      await storage.saveUserId('5');
      await storage.saveUserPhone('13800138000');
      await storage.saveUserNickname('修者');
      final u = await repo.getCurrentUser();
      expect(u, isNotNull);
      expect(u!.id, '5');
      expect(u.nickname, '修者');
    });
  });

  // silence unused import for UserModel
  // ignore: unused_element
  UserModel? suppressImport() => UserModel(id: '1', phone: '', nickname: '');
}
