import { friendshipRepository, FriendInfo, FriendshipStatus } from '../models/friendship.repository';
import { userRepository } from '../models/user.repository';
import { notificationRepository } from '../models/notification.repository';
import { withTransaction } from '../models/database';
import { REALM_NAMES } from '../types';
import { ValidationError, NotFoundError, ConflictError } from '../utils/errors';
import { wsBroadcaster } from '../ws/ws-broadcaster';
import { logger } from '../utils/logger';

const MAX_FRIENDS = 100;

export interface SendFriendRequestResult {
  friendship: { id: string; status: string };
  message: string;
}

export class FriendService {
  // 发送好友请求
  async sendRequest(userId: string, friendId: string): Promise<SendFriendRequestResult> {
    if (userId === friendId) {
      throw new ValidationError('不能添加自己为好友');
    }

    const friend = await userRepository.findById(friendId);
    if (!friend) {
      throw new NotFoundError('用户不存在');
    }

    const existing = await friendshipRepository.findFriendship(userId, friendId);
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
        const friendship = await withTransaction(async (tx) => {
          const currentFriendCount = await friendshipRepository.getFriendCount(userId);
          if (currentFriendCount >= MAX_FRIENDS) {
            throw new ConflictError(`好友数量已达上限（${MAX_FRIENDS}人），请先删除一些好友`);
          }
          // 直接更新状态为 pending
          const now = new Date().toISOString();
          await tx.run(
            `UPDATE friendships SET status = 'pending', updated_at = ? WHERE id = ?`,
            [now, existing.id]
          );
          return { ...existing, status: 'pending' as FriendshipStatus, updated_at: now };
        });
        const sender = await userRepository.findById(userId);
        await notificationRepository.create(friendId, 'friend_request', '好友请求', `${sender?.nickname || '有人'}请求添加你为好友`);
        return {
          friendship: { id: friendship.id, status: friendship.status },
          message: '好友请求已重新发送',
        };
      }
    }

    const friendship = await withTransaction(async (tx) => {
      if (await friendshipRepository.isBlocked(userId, friendId)) {
        throw new ConflictError('无法发送好友请求');
      }

      const currentFriendCount = await friendshipRepository.getFriendCount(userId);
      if (currentFriendCount >= MAX_FRIENDS) {
        throw new ConflictError(`好友数量已达上限（${MAX_FRIENDS}人），请先删除一些好友`);
      }

      // 直接构造 pending 记录
      const { v4: uuidv4 } = require('uuid');
      const id = uuidv4();
      const now = new Date().toISOString();
      await tx.run(
        `INSERT INTO friendships (id, user_id, friend_id, status, created_at, updated_at)
         VALUES (?, ?, ?, 'pending', ?, ?)`,
        [id, userId, friendId, now, now]
      );
      return { id, user_id: userId, friend_id: friendId, status: 'pending' as FriendshipStatus, created_at: now, updated_at: now };
    });

    const sender = await userRepository.findById(userId);
    await notificationRepository.create(friendId, 'friend_request', '好友请求', `${sender?.nickname || '有人'}请求添加你为好友`);

    return {
      friendship: { id: friendship.id, status: friendship.status },
      message: '好友请求已发送',
    };
  }

  // 通过用户名发送好友请求
  async sendRequestByUsername(userId: string, username: string): Promise<SendFriendRequestResult> {
    const friend = await userRepository.findByUsername(username);
    if (!friend) {
      throw new NotFoundError('用户不存在');
    }
    return await this.sendRequest(userId, friend.id);
  }

  // 接受好友请求
  async acceptRequest(userId: string, friendId: string): Promise<{ success: boolean; message: string }> {
    const currentFriendCount = await friendshipRepository.getFriendCount(userId);
    if (currentFriendCount >= MAX_FRIENDS) {
      throw new ConflictError(`好友数量已达上限（${MAX_FRIENDS}人），请先删除一些好友`);
    }

    return await withTransaction(async (tx) => {
      const success = await friendshipRepository.acceptRequest(userId, friendId);
      if (!success) {
        throw new NotFoundError('好友请求不存在或已处理');
      }
      const accepter = await userRepository.findById(userId);
      await notificationRepository.create(friendId, 'friend_accepted', '好友请求已通过', `${accepter?.nickname || '对方'}接受了你的好友请求`);
      return { success: true, message: '已添加好友' };
    });
  }

  // 拒绝好友请求
  async rejectRequest(userId: string, friendId: string): Promise<{ success: boolean; message: string }> {
    const success = await friendshipRepository.rejectRequest(userId, friendId);
    if (!success) {
      throw new NotFoundError('好友请求不存在或已处理');
    }
    return { success: true, message: '已拒绝好友请求' };
  }

  // 删除好友
  async deleteFriend(userId: string, friendId: string): Promise<{ success: boolean; message: string }> {
    if (!(await friendshipRepository.isFriend(userId, friendId))) {
      throw new ConflictError('不是好友关系');
    }
    const deleted = await friendshipRepository.deleteFriend(userId, friendId);
    if (!deleted) {
      throw new ConflictError('好友关系不存在或已删除');
    }
    return { success: true, message: '已删除好友' };
  }

  // 获取好友列表
  async getFriends(userId: string): Promise<FriendInfo[]> {
    const friends = await friendshipRepository.getFriends(userId);
    return friends.map((f) => ({
      ...f,
      realm_name: REALM_NAMES[f.realm_level] || '未知',
    }));
  }

  // 获取收到的好友请求
  async getPendingRequests(userId: string): Promise<FriendInfo[]> {
    const requests = await friendshipRepository.getPendingRequests(userId);
    return requests.map((f) => ({
      ...f,
      realm_name: REALM_NAMES[f.realm_level] || '未知',
    }));
  }

  // 获取发送的好友请求
  async getSentRequests(userId: string): Promise<FriendInfo[]> {
    const requests = await friendshipRepository.getSentRequests(userId);
    return requests.map((f) => ({
      ...f,
      realm_name: REALM_NAMES[f.realm_level] || '未知',
    }));
  }

  // 拉黑用户
  async blockUser(userId: string, blockId: string): Promise<{ success: boolean; message: string }> {
    if (userId === blockId) {
      throw new ValidationError('不能拉黑自己');
    }

    const user = await userRepository.findById(blockId);
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    await friendshipRepository.blockUser(userId, blockId);
    logger.info(`User blocked: by=${userId} target=${blockId}`);

    // 实时通知被拉黑方
    wsBroadcaster.toUser(blockId, 'block_changed', {
      action: 'blocked_by',
      by_user_id: userId,
    }, { topic: `user:${blockId}`, persist: false });

    return { success: true, message: '已拉黑该用户' };
  }

  // 取消拉黑
  async unblockUser(userId: string, blockId: string): Promise<{ success: boolean; message: string }> {
    const success = await friendshipRepository.unblockUser(userId, blockId);
    if (!success) {
      throw new ConflictError('未拉黑该用户');
    }
    wsBroadcaster.toUser(blockId, 'block_changed', {
      action: 'unblocked_by',
      by_user_id: userId,
    }, { topic: `user:${blockId}`, persist: false });
    return { success: true, message: '已取消拉黑' };
  }

  // 获取黑名单
  async getBlockedList(userId: string): Promise<FriendInfo[]> {
    const list = await friendshipRepository.getBlockedList(userId);
    return list.map((f) => ({
      ...f,
      realm_name: REALM_NAMES[f.realm_level] || '未知',
    }));
  }

  // 获取好友数量
  async getFriendCount(userId: string): Promise<number> {
    return await friendshipRepository.getFriendCount(userId);
  }

  // 检查好友关系
  async checkFriendship(userId: string, targetId: string): Promise<{ isFriend: boolean; status: string | null }> {
    const friendship = await friendshipRepository.findFriendship(userId, targetId);
    if (!friendship) {
      return { isFriend: false, status: null };
    }
    return { isFriend: friendship.status === 'accepted', status: friendship.status };
  }
}

export const friendService = new FriendService();