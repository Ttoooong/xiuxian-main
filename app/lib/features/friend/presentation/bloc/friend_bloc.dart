import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/models/friend_model.dart';
import '../../data/services/friend_api_service.dart';
import 'friend_event.dart';
import 'friend_state.dart';

/// 好友 BLoC
///
/// 管理好友相关的所有状态：好友列表、好友请求、
/// 发送/接受/拒绝请求、删除好友等。
class FriendBloc extends Bloc<FriendEvent, FriendState> {
  final FriendApiService _friendApiService;

  FriendBloc({
    required FriendApiService friendApiService,
  })  : _friendApiService = friendApiService,
        super(const FriendInitial()) {
    on<LoadFriends>(_onLoadFriends);
    on<LoadRequests>(_onLoadRequests);
    on<LoadBlockedUsers>(_onLoadBlockedUsers);
    on<SendRequest>(_onSendRequest);
    on<SendRequestByUsername>(_onSendRequestByUsername);
    on<AcceptRequest>(_onAcceptRequest);
    on<RejectRequest>(_onRejectRequest);
    on<DeleteFriend>(_onDeleteFriend);
    on<BlockUser>(_onBlockUser);
    on<UnblockUser>(_onUnblockUser);
  }

  /// 加载好友列表
  Future<void> _onLoadFriends(
    LoadFriends event,
    Emitter<FriendState> emit,
  ) async {
    emit(const FriendLoading());

    try {
      final results = await Future.wait<dynamic>([
        _friendApiService.getFriends(),
        _friendApiService.getPendingRequests(),
      ]);

      emit(FriendsLoaded(
        friends: results[0] as List<Friend>,
        pendingRequests: results[1] as List<FriendRequest>,
      ));
    } catch (e) {
      emit(FriendError(e.toString()));
    }
  }

  /// 加载黑名单
  Future<void> _onLoadBlockedUsers(
    LoadBlockedUsers event,
    Emitter<FriendState> emit,
  ) async {
    try {
      final blocked = await _friendApiService.getBlockedList();
      final currentState = state;

      if (currentState is FriendsLoaded) {
        emit(currentState.copyWith(blockedUsers: blocked));
      } else {
        emit(FriendsLoaded(blockedUsers: blocked));
      }
    } catch (e) {
      emit(FriendError(e.toString()));
    }
  }

  /// 解除拉黑
  Future<void> _onUnblockUser(
    UnblockUser event,
    Emitter<FriendState> emit,
  ) async {
    try {
      final result = await _friendApiService.unblockUser(event.userId);
      if (result['code'] == 0) {
        final blocked = await _friendApiService.getBlockedList();
        final currentState = state;

        emit(FriendActionSuccess(
          message: '已解除拉黑',
          blockedUsers: blocked,
          friends: currentState is FriendsLoaded ? currentState.friends : null,
          pendingRequests:
              currentState is FriendsLoaded ? currentState.pendingRequests : null,
        ));
      } else {
        emit(FriendError(result['message'] ?? '解除拉黑失败'));
      }
    } catch (e) {
      emit(FriendError('解除拉黑失败: $e'));
    }
  }

  /// 加载好友请求
  Future<void> _onLoadRequests(
    LoadRequests event,
    Emitter<FriendState> emit,
  ) async {
    try {
      final requests = await _friendApiService.getPendingRequests();
      final currentState = state;

      if (currentState is FriendsLoaded) {
        emit(currentState.copyWith(pendingRequests: requests));
      } else {
        emit(RequestsLoaded(requests: requests));
      }
    } catch (e) {
      emit(FriendError(e.toString()));
    }
  }

  /// 发送好友请求
  Future<void> _onSendRequest(
    SendRequest event,
    Emitter<FriendState> emit,
  ) async {
    try {
      final result = await _friendApiService.sendRequest(event.friendId);
      if (result['code'] == 0) {
        emit(const FriendActionSuccess(message: '好友请求已发送'));
      } else {
        emit(FriendError(result['message'] ?? '发送请求失败'));
      }
    } catch (e) {
      emit(FriendError('发送请求失败: $e'));
    }
  }

  /// 通过用户名发送好友请求
  Future<void> _onSendRequestByUsername(
    SendRequestByUsername event,
    Emitter<FriendState> emit,
  ) async {
    try {
      final result = await _friendApiService.sendRequestByUsername(event.username);
      if (result['code'] == 0) {
        emit(const FriendActionSuccess(message: '好友请求已发送'));
      } else {
        emit(FriendError(result['message'] ?? '发送请求失败'));
      }
    } catch (e) {
      emit(FriendError('发送请求失败: $e'));
    }
  }

  /// 接受好友请求
  Future<void> _onAcceptRequest(
    AcceptRequest event,
    Emitter<FriendState> emit,
  ) async {
    try {
      final result = await _friendApiService.acceptRequest(event.friendId);
      if (result['code'] == 0) {
        // 重新加载好友列表和请求
        final results = await Future.wait<dynamic>([
          _friendApiService.getFriends(),
          _friendApiService.getPendingRequests(),
        ]);

        emit(FriendActionSuccess(
          message: '已同意好友请求',
          friends: results[0] as List<Friend>?,
          pendingRequests: results[1] as List<FriendRequest>?,
        ));
      } else {
        emit(FriendError(result['message'] ?? '接受请求失败'));
      }
    } catch (e) {
      emit(FriendError('接受请求失败: $e'));
    }
  }

  /// 拒绝好友请求
  Future<void> _onRejectRequest(
    RejectRequest event,
    Emitter<FriendState> emit,
  ) async {
    try {
      final result = await _friendApiService.rejectRequest(event.friendId);
      if (result['code'] == 0) {
        // 重新加载请求列表
        final requests = await _friendApiService.getPendingRequests();
        final currentState = state;

        if (currentState is FriendsLoaded) {
          emit(FriendActionSuccess(
            message: '已拒绝好友请求',
            friends: currentState.friends,
            pendingRequests: requests,
          ));
        } else {
          emit(FriendActionSuccess(
            message: '已拒绝好友请求',
            pendingRequests: requests,
          ));
        }
      } else {
        emit(FriendError(result['message'] ?? '拒绝请求失败'));
      }
    } catch (e) {
      emit(FriendError('拒绝请求失败: $e'));
    }
  }

  /// 删除好友
  Future<void> _onDeleteFriend(
    DeleteFriend event,
    Emitter<FriendState> emit,
  ) async {
    try {
      final result = await _friendApiService.deleteFriend(event.friendId);
      if (result['code'] == 0) {
        // 重新加载好友列表
        final friends = await _friendApiService.getFriends();
        final currentState = state;

        emit(FriendActionSuccess(
          message: '已删除好友',
          friends: friends,
          pendingRequests: currentState is FriendsLoaded
              ? currentState.pendingRequests
              : null,
        ));
      } else {
        emit(FriendError(result['message'] ?? '删除好友失败'));
      }
    } catch (e) {
      emit(FriendError('删除好友失败: $e'));
    }
  }

  /// 拉黑用户
  Future<void> _onBlockUser(
    BlockUser event,
    Emitter<FriendState> emit,
  ) async {
    try {
      final result = await _friendApiService.blockUser(event.userId, reason: event.reason);
      if (result['code'] == 0) {
        emit(const FriendActionSuccess(message: '已拉黑用户'));
        // 重新加载好友列表
        add(const LoadFriends());
      } else {
        emit(FriendError(result['message'] ?? '拉黑用户失败'));
      }
    } catch (e) {
      emit(FriendError('拉黑用户失败: $e'));
    }
  }
}
