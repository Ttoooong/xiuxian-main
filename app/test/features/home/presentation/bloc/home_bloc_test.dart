import 'dart:async';

import 'package:dartz/dartz.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/network/api_client.dart';
import 'package:xiuxian_app/core/storage/secure_storage.dart';
import 'package:xiuxian_app/features/auth/data/models/user_model.dart';
import 'package:xiuxian_app/features/auth/domain/repositories/auth_repository.dart';
import 'package:xiuxian_app/features/auth/presentation/bloc/auth_bloc.dart';
import 'package:xiuxian_app/features/auth/presentation/bloc/auth_event.dart';
import 'package:xiuxian_app/features/auth/presentation/bloc/auth_state.dart';
import 'package:xiuxian_app/features/home/presentation/bloc/home_bloc.dart';
import 'package:xiuxian_app/features/home/presentation/bloc/home_event.dart';
import 'package:xiuxian_app/features/home/presentation/bloc/home_state.dart';
import 'package:xiuxian_app/features/item/data/services/item_api_service.dart';
import 'package:xiuxian_app/features/notification/data/services/notification_api_service.dart';
import 'package:xiuxian_app/features/realm/data/services/realm_api_service.dart';

/// Stubs AuthRepository to satisfy the AuthBloc constructor without doing
/// any real work. The actual auth state is overridden via [FakeAuthBloc].
class _NoopAuthRepository implements AuthRepository {
  @override
  Future<Either<AuthFailure, void>> sendSmsCode(String phone) async {
    return const Right(null);
  }

  @override
  Future<Either<AuthFailure, LoginResponse>> login({
    required String phone,
    required String password,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<Either<AuthFailure, LoginResponse>> register({
    required String phone,
    required String password,
    required String code,
    String? nickname,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<Either<AuthFailure, UserModel>> getProfile() async {
    throw UnimplementedError();
  }

  @override
  Future<Either<AuthFailure, UserModel>> updateProfile({
    String? nickname,
    String? avatar,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<bool> isLoggedIn() async => false;

  @override
  Future<void> logout() async {}

  @override
  Future<UserModel?> getCurrentUser() async => null;
}

class FakeAuthBloc extends AuthBloc {
  AuthState _state;
  FakeAuthBloc(this._state) : super(authRepository: _NoopAuthRepository());

  @override
  AuthState get state => _state;

  void setState(AuthState s) {
    _state = s;
  }

  @override
  void add(AuthEvent event) {
    // ignore — we drive state explicitly
  }
}

class FakeNotificationService extends NotificationApiService {
  FakeNotificationService() : super(FakeApi());
  int unreadCount = 0;
  @override
  Future<int> getUnreadCount({String? category}) async => unreadCount;
}

class FakeRealmService extends RealmApiService {
  FakeRealmService() : super(FakeApi());
  BreakthroughStatus? breakthrough;
  @override
  Future<BreakthroughStatus> getBreakthroughStatus() async {
    if (breakthrough == null) {
      throw StateError('no breakthrough configured');
    }
    return breakthrough!;
  }
}

class FakeItemService extends ItemApiService {
  FakeItemService() : super(FakeApi());
  Map<String, dynamic> currency = {'copper': 0, 'silver': 0, 'gold': 0};
  Map<String, dynamic> checkinResult = {'code': 0, 'checked_in': true};
  @override
  Future<Map<String, dynamic>> getCurrency() async => Map.of(currency);
  @override
  Future<Map<String, dynamic>> checkin() async => Map.of(checkinResult);
}

class FakeApi extends ApiClient {
  FakeApi() : super(secureStorage: _DummyStorage());
  @override
  Future<Response<T>> get<T>(String path,
      {Map<String, dynamic>? queryParameters, Options? options}) async {
    throw UnimplementedError();
  }

  @override
  Future<Response<T>> post<T>(String path,
      {dynamic data,
      Map<String, dynamic>? queryParameters,
      Options? options}) async {
    throw UnimplementedError();
  }

  @override
  Future<Response<T>> put<T>(String path,
      {dynamic data,
      Map<String, dynamic>? queryParameters,
      Options? options}) async {
    throw UnimplementedError();
  }

  @override
  Future<Response<T>> patch<T>(String path,
      {dynamic data,
      Map<String, dynamic>? queryParameters,
      Options? options}) async {
    throw UnimplementedError();
  }

  @override
  Future<Response<T>> delete<T>(String path,
      {dynamic data,
      Map<String, dynamic>? queryParameters,
      Options? options}) async {
    throw UnimplementedError();
  }
}

class _DummyStorage implements SecureStorageInterface {
  @override
  Future<void> saveToken(String t) async {}
  @override
  Future<String?> getToken() async => null;
  @override
  Future<void> saveRefreshToken(String t) async {}
  @override
  Future<String?> getRefreshToken() async => null;
  @override
  Future<void> saveUserId(String id) async {}
  @override
  Future<String?> getUserId() async => null;
  @override
  Future<void> saveUserPhone(String p) async {}
  @override
  Future<String?> getUserPhone() async => null;
  @override
  Future<void> saveUserNickname(String n) async {}
  @override
  Future<String?> getUserNickname() async => null;
  @override
  Future<void> clearAll() async {}
  @override
  Future<bool> isLoggedIn() async => false;
  @override
  Future<String?> read(String key) async => null;
  @override
  Future<void> write(String key, String value) async {}
  @override
  Future<void> delete(String key) async {}
}

UserModel _user({int trueQi = 100}) => UserModel(
      id: 'u1',
      phone: '13800138000',
      nickname: '张三',
      trueQi: trueQi,
    );

/// Collects emitted states during [body] into the returned list.
Future<List<HomeState>> _collectStates(
  Stream<HomeState> stream,
  Future<void> Function() body,
) async {
  final emitted = <HomeState>[];
  final sub = stream.listen(emitted.add);
  try {
    await body();
    await Future<void>.delayed(const Duration(milliseconds: 50));
  } finally {
    await sub.cancel();
  }
  return emitted;
}

void main() {
  late FakeNotificationService notif;
  late FakeRealmService realm;
  late FakeItemService items;
  late FakeAuthBloc auth;
  late HomeBloc bloc;

  setUp(() {
    notif = FakeNotificationService();
    realm = FakeRealmService();
    items = FakeItemService();
    auth = FakeAuthBloc(const AuthUnauthenticated());
    bloc = HomeBloc(
      authBloc: auth,
      notificationApiService: notif,
      realmApiService: realm,
      itemApiService: items,
      apiClient: FakeApi(),
    );
  });

  tearDown(() async {
    await bloc.close();
  });

  test('initial state is HomeInitial', () {
    expect(bloc.state, const HomeInitial());
  });

  test('LoadHomeData emits Loading then Loaded (unauthenticated)', () async {
    notif.unreadCount = 0;
    final emitted = await _collectStates(bloc.stream, () async {
      bloc.add(const LoadHomeData());
    });
    expect(emitted.first, const HomeLoading());
    expect(emitted.last, isA<HomeLoaded>());
    final loaded = emitted.last as HomeLoaded;
    expect(loaded.user, isNull);
    expect(loaded.notificationCount, 0);
  });

  test('LoadHomeData picks up user info from auth bloc', () async {
    auth.setState(AuthAuthenticated(_user(trueQi: 250)));
    notif.unreadCount = 5;
    final emitted = await _collectStates(bloc.stream, () async {
      bloc.add(const LoadHomeData());
    });
    expect(emitted.last, isA<HomeLoaded>());
    final loaded = emitted.last as HomeLoaded;
    expect(loaded.user, isNotNull);
    expect(loaded.trueQi, 250);
    expect(loaded.notificationCount, 5);
  });

  test('LoadHomeData continues when getUnreadCount errors', () async {
    auth.setState(AuthAuthenticated(_user()));
    notif.unreadCount = 0; // baseline; overridden in fakeThrowing
    final throwing = ThrowingNotif();
    final b2 = HomeBloc(
      authBloc: auth,
      notificationApiService: throwing,
      realmApiService: realm,
      itemApiService: items,
      apiClient: FakeApi(),
    );
    final emitted = await _collectStates(b2.stream, () async {
      b2.add(const LoadHomeData());
    });
    expect(emitted.last, isA<HomeLoaded>());
    await b2.close();
  });

  test('LoadCurrency updates currency when authenticated', () async {
    auth.setState(AuthAuthenticated(_user()));
    notif.unreadCount = 0;
    // Get into HomeLoaded first
    bloc.add(const LoadHomeData());
    await expectLater(
      bloc.stream,
      emitsThrough(predicate<HomeState>((s) => s is HomeLoaded)),
    );

    items.currency = {'copper': 10, 'silver': 5, 'gold': 1};
    bloc.add(const LoadCurrency());
    await expectLater(
      bloc.stream,
      emitsThrough(
        predicate<HomeState>(
          (s) => s is HomeLoaded && s.copper == 10 && s.silver == 5 && s.gold == 1,
        ),
      ),
    );
  });

  test('DoCheckIn flips checkedIn to true on success', () async {
    auth.setState(AuthAuthenticated(_user()));
    bloc.add(const LoadHomeData());
    await expectLater(
      bloc.stream,
      emitsThrough(predicate<HomeState>((s) => s is HomeLoaded && !s.checkedIn)),
    );

    bloc.add(const DoCheckIn());
    await expectLater(
      bloc.stream,
      emitsThrough(
        predicate<HomeState>(
          (s) => s is HomeLoaded && s.checkedIn && !s.isCheckingIn,
        ),
      ),
    );
  });

  test('DoCheckIn is a no-op if already checked in', () async {
    auth.setState(AuthAuthenticated(_user()));
    bloc.add(const LoadHomeData());
    await expectLater(
      bloc.stream,
      emitsThrough(predicate<HomeState>((s) => s is HomeLoaded)),
    );
    bloc.add(const DoCheckIn());
    await expectLater(
      bloc.stream,
      emitsThrough(
        predicate<HomeState>(
          (s) => s is HomeLoaded && s.checkedIn,
        ),
      ),
    );
    // Second check-in attempt should not change state
    bloc.add(const DoCheckIn());
    await Future<void>.delayed(const Duration(milliseconds: 50));
    final s = bloc.state as HomeLoaded;
    expect(s.checkedIn, isTrue);
  });
}

class ThrowingNotif extends FakeNotificationService {
  @override
  Future<int> getUnreadCount({String? category}) async {
    throw Exception('boom');
  }
}
