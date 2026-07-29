import 'package:equatable/equatable.dart';

import '../../data/models/friend_model.dart';

/// 好友状态基类
abstract class FriendState extends Equatable {
  const FriendState();

  @override
  List<Object?> get props => [];
}

/// 初始状态
class FriendInitial extends FriendState {
  const FriendInitial();
}

/// 加载中
class FriendLoading extends FriendState {
  const FriendLoading();
}

/// 好友列表加载完成
class FriendsLoaded extends FriendState {
  final List<Friend> friends;
  final List<FriendRequest> pendingRequests;
  final List<Friend> blockedUsers;

  const FriendsLoaded({
    this.friends = const [],
    this.pendingRequests = const [],
    this.blockedUsers = const [],
  });

  @override
  List<Object?> get props => [friends, pendingRequests, blockedUsers];

  FriendsLoaded copyWith({
    List<Friend>? friends,
    List<FriendRequest>? pendingRequests,
    List<Friend>? blockedUsers,
  }) {
    return FriendsLoaded(
      friends: friends ?? this.friends,
      pendingRequests: pendingRequests ?? this.pendingRequests,
      blockedUsers: blockedUsers ?? this.blockedUsers,
    );
  }
}

/// 好友请求列表加载完成
class RequestsLoaded extends FriendState {
  final List<FriendRequest> requests;

  const RequestsLoaded({this.requests = const []});

  @override
  List<Object?> get props => [requests];
}

/// 好友操作成功
class FriendActionSuccess extends FriendState {
  final String message;
  final List<Friend>? friends;
  final List<FriendRequest>? pendingRequests;
  final List<Friend>? blockedUsers;

  const FriendActionSuccess({
    required this.message,
    this.friends,
    this.pendingRequests,
    this.blockedUsers,
  });

  @override
  List<Object?> get props => [message, friends, pendingRequests, blockedUsers];
}

/// 好友错误
class FriendError extends FriendState {
  final String message;

  const FriendError(this.message);

  @override
  List<Object?> get props => [message];
}
