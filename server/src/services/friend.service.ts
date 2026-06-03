import { friendshipRepository, FriendInfo, FriendshipStatus } from '../models/friendship.repository';
import { userRepository } from '../models/user.repository';
import { notificationRepository } from '../models/notification.repository';
import { REALM_NAMES } from '../types';
import { ValidationError, NotFoundError, ConflictError } from '../utils/errors';

const MAX_FRIENDS = 100;

export interface SendFriendRequestResult {
  friendship: { id: string; status: string };
  message: string;
}

export class FriendService {
  // 发送好友请求
  sendRequest(userId: string, friendId: string): SendFriendRequestResult {
    if (userId === friendId) {
      throw new ValidationError('不能添加自己为好友');
    }

    const friend = userRepository.findById(friendId);
    if (!friend) {
      throw new NotFoundError('用户不存在');
    }

    const existing = friendshipRepository.findFriendship(userId, friendId);
    if (existing) {
      if (existing.status === 'accepted') {
        throw new ConflictError('已经是好友了');
      } else if (existing.status === 'pending') {
        throw new ConflictError('已发送好友请求，等待对方确认');
      } else if (existing.status === 'blocked') {
        if (existing.user_id === userId) {
          throw new ConflictError('您已拉黑该用户，请先取消拉黑');
        } else {
          throw new ConflictError('无法发送好友请求');
        }
      } else if (existing.status === 'rejected') {
        // 被拒绝后重新发送：检查好友上限后更新状态为 pending
        const { withTransactionSync } = require('../models/database');
        const friendship = withTransactionSync(() => {
          const currentFriendCount = friendshipRepository.getFriendCount(userId);
          if (currentFriendCount >= MAX_FRIENDS) {
            throw new ConflictError(`好友数量已达上限（${MAX_FRIENDS}人），请先删除一些好友`);
          }
          return friendshipRepository.sendRequestInternal(userId, friendId);
        });
        const sender = userRepository.findById(userId);
        notificationRepository.create(friendId, 'friend_request', '好友请求', `${sender?.nickname || '有人'}请求添加你为好友`);
        return {
          friendship: { id: friendship.id, status: friendship.status },
          message: '好友请求已重新发送',
        };
      }
    }

    const { withTransactionSync } = require('../models/database');

    const friendship = withTransactionSync(() => {
      if (friendshipRepository.isBlocked(userId, friendId)) {
        throw new ConflictError('无法发送好友请求');
      }

      const currentFriendCount = friendshipRepository.getFriendCount(userId);
      if (currentFriendCount >= MAX_FRIENDS) {
        throw new ConflictError(`好友数量已达上限（${MAX_FRIENDS}人），请先删除一些好友`);
      }

      return friendshipRepository.sendRequestInternal(userId, friendId);
    });

    const sender = userRepository.findById(userId);
    notificationRepository.create(friendId, 'friend_request', '好友请求', `${sender?.nickname || '有人'}请求添加你为好友`);

    return {
      friendship: { id: friendship.id, status: friendship.status },
      message: '好友请求已发送',
    };
  }

  // 通过用户名发送好友请求
  sendRequestByUsername(userId: string, username: string): SendFriendRequestResult {
    const friend = userRepository.findByUsername(username);
    if (!friend) {
      throw new NotFoundError('用户不存在');
    }
    return this.sendRequest(userId, friend.id);
  }

  // 接受好友请求
  acceptRequest(userId: string, friendId: string): { success: boolean; message: string } {
    const currentFriendCount = friendshipRepository.getFriendCount(userId);
    if (currentFriendCount >= MAX_FRIENDS) {
      throw new ConflictError(`好友数量已达上限（${MAX_FRIENDS}人），请先删除一些好友`);
    }

    const success = friendshipRepository.acceptRequest(userId, friendId);
    if (!success) {
      throw new NotFoundError('好友请求不存在或已处理');
    }
    const accepter = userRepository.findById(userId);
    notificationRepository.create(friendId, 'friend_accepted', '好友请求已通过', `${accepter?.nickname || '对方'}接受了你的好友请求`);
    return { success: true, message: '已添加好友' };
  }

  // 拒绝好友请求
  rejectRequest(userId: string, friendId: string): { success: boolean; message: string } {
    const success = friendshipRepository.rejectRequest(userId, friendId);
    if (!success) {
      throw new NotFoundError('好友请求不存在或已处理');
    }
    return { success: true, message: '已拒绝好友请求' };
  }

  // 删除好友
  deleteFriend(userId: string, friendId: string): { success: boolean; message: string } {
    if (!friendshipRepository.isFriend(userId, friendId)) {
      throw new ConflictError('不是好友关系');
    }
    const deleted = friendshipRepository.deleteFriend(userId, friendId);
    if (!deleted) {
      throw new ConflictError('好友关系不存在或已删除');
    }
    return { success: true, message: '已删除好友' };
  }

  // 获取好友列表
  getFriends(userId: string): FriendInfo[] {
    return friendshipRepository.getFriends(userId).map(f => ({
      ...f,
      realm_name: REALM_NAMES[f.realm_level] || '未知',
    }));
  }

  // 获取收到的好友请求
  getPendingRequests(userId: string): FriendInfo[] {
    return friendshipRepository.getPendingRequests(userId).map(f => ({
      ...f,
      realm_name: REALM_NAMES[f.realm_level] || '未知',
    }));
  }

  // 获取发送的好友请求
  getSentRequests(userId: string): FriendInfo[] {
    return friendshipRepository.getSentRequests(userId).map(f => ({
      ...f,
      realm_name: REALM_NAMES[f.realm_level] || '未知',
    }));
  }

  // 拉黑用户
  blockUser(userId: string, blockId: string): { success: boolean; message: string } {
    if (userId === blockId) {
      throw new ValidationError('不能拉黑自己');
    }

    const user = userRepository.findById(blockId);
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    friendshipRepository.blockUser(userId, blockId);
    return { success: true, message: '已拉黑该用户' };
  }

  // 取消拉黑
  unblockUser(userId: string, blockId: string): { success: boolean; message: string } {
    const success = friendshipRepository.unblockUser(userId, blockId);
    if (!success) {
      throw new ConflictError('未拉黑该用户');
    }
    return { success: true, message: '已取消拉黑' };
  }

  // 获取黑名单
  getBlockedList(userId: string): FriendInfo[] {
    return friendshipRepository.getBlockedList(userId).map(f => ({
      ...f,
      realm_name: REALM_NAMES[f.realm_level] || '未知',
    }));
  }

  // 获取好友数量
  getFriendCount(userId: string): number {
    return friendshipRepository.getFriendCount(userId);
  }

  // 检查好友关系
  checkFriendship(userId: string, targetId: string): { isFriend: boolean; status: string | null } {
    const friendship = friendshipRepository.findFriendship(userId, targetId);
    if (!friendship) {
      return { isFriend: false, status: null };
    }
    return { isFriend: friendship.status === 'accepted', status: friendship.status };
  }
}

export const friendService = new FriendService();
