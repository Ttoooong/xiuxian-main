import db, { withTransaction } from './database';
import { v4 as uuidv4 } from 'uuid';

export type FriendshipStatus = 'pending' | 'accepted' | 'rejected' | 'blocked';

export interface Friendship {
  id: string;
  user_id: string;
  friend_id: string;
  status: FriendshipStatus;
  created_at: string;
  updated_at: string;
}

export interface FriendInfo {
  id: string;
  user_id: string;
  friend_id: string;
  status: FriendshipStatus;
  created_at: string;
  updated_at: string;
  username: string;
  nickname: string;
  avatar: string | null;
  realm_level: number;
  realm_name: string;
}

export class FriendshipRepository {
  // 发送好友请求（事务内部版本）
  private async sendRequestInternal(userId: string, friendId: string, tx: any): Promise<Friendship> {
    const now = new Date().toISOString();

    // 检查是否已有记录（可能被拒绝），有则更新状态
    const existing = await this.findFriendship(userId, friendId);
    if (existing && existing.status === 'rejected') {
      if (existing.user_id !== userId) {
        // 方向反转：删除旧记录，创建新记录
        await tx.run('DELETE FROM friendships WHERE id = ?', [existing.id]);
      } else {
        await tx.run(
          `UPDATE friendships SET status = 'pending', updated_at = ? WHERE id = ?`,
          [now, existing.id]
        );
        return { ...existing, status: 'pending', updated_at: now };
      }
    }

    const id = uuidv4();
    await tx.run(
      `INSERT INTO friendships (id, user_id, friend_id, status, created_at, updated_at)
       VALUES (?, ?, ?, 'pending', ?, ?)`,
      [id, userId, friendId, now, now]
    );

    return { id, user_id: userId, friend_id: friendId, status: 'pending', created_at: now, updated_at: now };
  }

  // 发送好友请求（独立事务版本）
  async sendRequest(userId: string, friendId: string): Promise<Friendship> {
    if (userId === friendId) throw new Error('不能添加自己为好友');
    return await withTransaction(async (tx) => {
      return await this.sendRequestInternal(userId, friendId, tx);
    });
  }

  // 查找好友关系
  async findFriendship(userId: string, friendId: string): Promise<Friendship | null> {
    return (await db.get(
      `SELECT * FROM friendships
       WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`,
      [userId, friendId, friendId, userId]
    )) as Friendship | null;
  }

  // 更新好友状态
  async updateStatus(userId: string, friendId: string, status: FriendshipStatus): Promise<boolean> {
    const now = new Date().toISOString();
    const result = await db.run(
      `UPDATE friendships SET status = ?, updated_at = ?
       WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`,
      [status, now, userId, friendId, friendId, userId]
    );
    return result.changes > 0;
  }

  // 接受好友请求
  async acceptRequest(userId: string, friendId: string): Promise<boolean> {
    const result = await db.run(
      `UPDATE friendships SET status = 'accepted', updated_at = ?
       WHERE user_id = ? AND friend_id = ? AND status = 'pending'`,
      [new Date().toISOString(), friendId, userId]
    );
    return result.changes > 0;
  }

  // 拒绝好友请求
  async rejectRequest(userId: string, friendId: string): Promise<boolean> {
    const result = await db.run(
      `UPDATE friendships SET status = 'rejected', updated_at = ?
       WHERE user_id = ? AND friend_id = ? AND status = 'pending'`,
      [new Date().toISOString(), friendId, userId]
    );
    return result.changes > 0;
  }

  // 删除好友
  async deleteFriend(userId: string, friendId: string): Promise<boolean> {
    const result = await db.run(
      `DELETE FROM friendships
       WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = 'accepted'`,
      [userId, friendId, friendId, userId]
    );
    return result.changes > 0;
  }

  // 获取好友列表
  async getFriends(userId: string): Promise<FriendInfo[]> {
    return (await db.all(
      `SELECT f.*, u.username, u.nickname, u.avatar, uc.realm_level, uc.realm_name
       FROM friendships f
       JOIN users u ON (CASE WHEN f.user_id = ? THEN f.friend_id = u.id ELSE f.user_id = u.id END)
       JOIN user_cultivation uc ON u.id = uc.user_id
       WHERE (f.user_id = ? OR f.friend_id = ?) AND f.status = 'accepted'
       ORDER BY uc.realm_level DESC, uc.total_qi DESC`,
      [userId, userId, userId]
    )) as FriendInfo[];
  }

  // 获取好友请求列表（收到的）
  async getPendingRequests(userId: string): Promise<FriendInfo[]> {
    return (await db.all(
      `SELECT f.*, u.username, u.nickname, u.avatar, uc.realm_level, uc.realm_name
       FROM friendships f
       JOIN users u ON f.user_id = u.id
       JOIN user_cultivation uc ON u.id = uc.user_id
       WHERE f.friend_id = ? AND f.status = 'pending'
       ORDER BY f.created_at DESC`,
      [userId]
    )) as FriendInfo[];
  }

  // 获取已发送的好友请求
  async getSentRequests(userId: string): Promise<FriendInfo[]> {
    return (await db.all(
      `SELECT f.*, u.username, u.nickname, u.avatar, uc.realm_level, uc.realm_name
       FROM friendships f
       JOIN users u ON f.friend_id = u.id
       JOIN user_cultivation uc ON u.id = uc.user_id
       WHERE f.user_id = ? AND f.status = 'pending'
       ORDER BY f.created_at DESC`,
      [userId]
    )) as FriendInfo[];
  }

  // 检查是否是好友
  async isFriend(userId: string, friendId: string): Promise<boolean> {
    const result = await db.get(
      `SELECT id FROM friendships
       WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = 'accepted'`,
      [userId, friendId, friendId, userId]
    );
    return !!result;
  }

  // 获取好友数量
  async getFriendCount(userId: string): Promise<number> {
    const row = (await db.get(
      `SELECT COUNT(*) as count FROM friendships
       WHERE (user_id = ? OR friend_id = ?) AND status = 'accepted'`,
      [userId, userId]
    )) as { count: string } | undefined;
    return parseInt(row?.count ?? '0');
  }

  // 拉黑用户（确保 blocker 始终是 user_id，以便 getBlockedList 查询正确）
  async blockUser(userId: string, blockId: string): Promise<boolean> {
    return await withTransaction(async (tx) => {
      const existing = await this.findFriendship(userId, blockId);
      if (existing) {
        await tx.run('DELETE FROM friendships WHERE id = ?', [existing.id]);
      }

      const id = uuidv4();
      const now = new Date().toISOString();
      await tx.run(
        `INSERT INTO friendships (id, user_id, friend_id, status, created_at, updated_at)
         VALUES (?, ?, ?, 'blocked', ?, ?)`,
        [id, userId, blockId, now, now]
      );
      return true;
    });
  }

  // 取消拉黑
  async unblockUser(userId: string, blockId: string): Promise<boolean> {
    const result = await db.run(
      `DELETE FROM friendships
       WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = 'blocked'`,
      [userId, blockId, blockId, userId]
    );
    return result.changes > 0;
  }

  // 获取黑名单
  async getBlockedList(userId: string): Promise<FriendInfo[]> {
    return (await db.all(
      `SELECT f.*, u.username, u.nickname, u.avatar, uc.realm_level, uc.realm_name
       FROM friendships f
       JOIN users u ON f.friend_id = u.id
       JOIN user_cultivation uc ON u.id = uc.user_id
       WHERE f.user_id = ? AND f.status = 'blocked'
       ORDER BY f.created_at DESC`,
      [userId]
    )) as FriendInfo[];
  }

  // 检查是否被拉黑
  async isBlocked(userId: string, targetId: string): Promise<boolean> {
    const result = await db.get(
      `SELECT id FROM friendships
       WHERE user_id = ? AND friend_id = ? AND status = 'blocked'`,
      [targetId, userId]
    );
    return !!result;
  }

  // ==================== 给其他模块复用的纯查询/更新方法 ====================

  /** 查双方好友关系（接受状态），用于 /profile 与 /remark */
  async findAcceptedBetween(userIdA: string, userIdB: string): Promise<{ id: string; user_id: string; remark: string | null; intimacy: number; last_interaction_at: string | null } | null> {
    return (await db.get(
      `SELECT id, user_id, remark, intimacy, last_interaction_at FROM friendships
       WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))
         AND status = 'accepted'`,
      [userIdA, userIdB, userIdB, userIdA]
    )) as any;
  }

  /** 更新好友备注 */
  async updateRemark(friendshipId: string, remark: string | null): Promise<number> {
    const result = await db.run(
      'UPDATE friendships SET remark = ? WHERE id = ?',
      [remark, friendshipId]
    );
    return result.changes;
  }

  /** 更新拉黑原因 */
  async updateBlockReason(userId: string, targetId: string, reason: string | null): Promise<number> {
    const result = await db.run(
      `UPDATE friendships SET block_reason = ?
       WHERE user_id = ? AND friend_id = ? AND status = 'blocked'`,
      [reason, userId, targetId]
    );
    return result.changes;
  }
}

export const friendshipRepository = new FriendshipRepository();