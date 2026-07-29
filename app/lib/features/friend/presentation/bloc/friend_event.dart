import 'package:equatable/equatable.dart';

/// 好友事件基类
abstract class FriendEvent extends Equatable {
  const FriendEvent();

  @override
  List<Object?> get props => [];
}

/// 加载好友列表
class LoadFriends extends FriendEvent {
  const LoadFriends();
}

/// 加载好友请求
class LoadRequests extends FriendEvent {
  const LoadRequests();
}

/// 发送好友请求
class SendRequest extends FriendEvent {
  final String friendId;

  const SendRequest(this.friendId);

  @override
  List<Object?> get props => [friendId];
}

/// 通过用户名发送好友请求
class SendRequestByUsername extends FriendEvent {
  final String username;

  const SendRequestByUsername(this.username);

  @override
  List<Object?> get props => [username];
}

/// 接受好友请求
class AcceptRequest extends FriendEvent {
  final String friendId;

  const AcceptRequest(this.friendId);

  @override
  List<Object?> get props => [friendId];
}

/// 拒绝好友请求
class RejectRequest extends FriendEvent {
  final String friendId;

  const RejectRequest(this.friendId);

  @override
  List<Object?> get props => [friendId];
}

/// 删除好友
class DeleteFriend extends FriendEvent {
  final String friendId;

  const DeleteFriend(this.friendId);

  @override
  List<Object?> get props => [friendId];
}

/// 拉黑用户
class BlockUser extends FriendEvent {
  final String userId;
  final String? reason;

  const BlockUser(this.userId, {this.reason});

  @override
  List<Object?> get props => [userId, reason];
}

/// 加载黑名单
class LoadBlockedUsers extends FriendEvent {
  const LoadBlockedUsers();
}

/// 解除拉黑
class UnblockUser extends FriendEvent {
  final String userId;

  const UnblockUser(this.userId);

  @override
  List<Object?> get props => [userId];
}
