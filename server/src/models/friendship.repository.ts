import db, { withTransactionSync } from './database';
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
  // 发送好友请求（非事务版本，供外部事务调用）
  sendRequestInternal(userId: string, friendId: string): Friendship {
    const now = new Date().toISOString();

    // 检查是否已有记录（可能被拒绝），有则更新状态
    const existing = this.findFriendship(userId, friendId);
    if (existing && existing.status === 'rejected') {
      if (existing.user_id !== userId) {
        // 方向反转：删除旧记录，创建新记录
        db.prepare('DELETE FROM friendships WHERE id = ?').run(existing.id);
      } else {
        db.prepare(`
          UPDATE friendships SET status = 'pending', updated_at = ? WHERE id = ?
        `).run(now, existing.id);
        return { ...existing, status: 'pending', updated_at: now };
      }
    }

    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO friendships (id, user_id, friend_id, status, created_at, updated_at)
      VALUES (?, ?, ?, 'pending', ?, ?)
    `);
    stmt.run(id, userId, friendId, now, now);

    return { id, user_id: userId, friend_id: friendId, status: 'pending', created_at: now, updated_at: now };
  }

  // 发送好友请求（独立事务版本）
  sendRequest(userId: string, friendId: string): Friendship {
    if (userId === friendId) throw new Error('不能添加自己为好友');
    return withTransactionSync(() => this.sendRequestInternal(userId, friendId));
  }

  // 查找好友关系
  findFriendship(userId: string, friendId: string): Friendship | null {
    const stmt = db.prepare(`
      SELECT * FROM friendships 
      WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)
    `);
    return stmt.get(userId, friendId, friendId, userId) as Friendship | null;
  }

  // 更新好友状态
  updateStatus(userId: string, friendId: string, status: FriendshipStatus): boolean {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE friendships SET status = ?, updated_at = ?
      WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)
    `);
    const result = stmt.run(status, now, userId, friendId, friendId, userId);
    return result.changes > 0;
  }

  // 接受好友请求
  acceptRequest(userId: string, friendId: string): boolean {
    // 更新状态为 accepted
    const stmt = db.prepare(`
      UPDATE friendships SET status = 'accepted', updated_at = ?
      WHERE user_id = ? AND friend_id = ? AND status = 'pending'
    `);
    const result = stmt.run(new Date().toISOString(), friendId, userId);
    return result.changes > 0;
  }

  // 拒绝好友请求
  rejectRequest(userId: string, friendId: string): boolean {
    const stmt = db.prepare(`
      UPDATE friendships SET status = 'rejected', updated_at = ?
      WHERE user_id = ? AND friend_id = ? AND status = 'pending'
    `);
    const result = stmt.run(new Date().toISOString(), friendId, userId);
    return result.changes > 0;
  }

  // 删除好友
  deleteFriend(userId: string, friendId: string): boolean {
    const stmt = db.prepare(`
      DELETE FROM friendships 
      WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = 'accepted'
    `);
    const result = stmt.run(userId, friendId, friendId, userId);
    return result.changes > 0;
  }

  // 获取好友列表
  getFriends(userId: string): FriendInfo[] {
    const stmt = db.prepare(`
      SELECT f.*, u.username, u.nickname, u.avatar, uc.realm_level, uc.realm_name
      FROM friendships f
      JOIN users u ON (CASE WHEN f.user_id = ? THEN f.friend_id = u.id ELSE f.user_id = u.id END)
      JOIN user_cultivation uc ON u.id = uc.user_id
      WHERE (f.user_id = ? OR f.friend_id = ?) AND f.status = 'accepted'
      ORDER BY uc.realm_level DESC, uc.total_qi DESC
    `);
    return stmt.all(userId, userId, userId) as FriendInfo[];
  }

  // 获取好友请求列表（收到的）
  getPendingRequests(userId: string): FriendInfo[] {
    const stmt = db.prepare(`
      SELECT f.*, u.username, u.nickname, u.avatar, uc.realm_level, uc.realm_name
      FROM friendships f
      JOIN users u ON f.user_id = u.id
      JOIN user_cultivation uc ON u.id = uc.user_id
      WHERE f.friend_id = ? AND f.status = 'pending'
      ORDER BY f.created_at DESC
    `);
    return stmt.all(userId) as FriendInfo[];
  }

  // 获取已发送的好友请求
  getSentRequests(userId: string): FriendInfo[] {
    const stmt = db.prepare(`
      SELECT f.*, u.username, u.nickname, u.avatar, uc.realm_level, uc.realm_name
      FROM friendships f
      JOIN users u ON f.friend_id = u.id
      JOIN user_cultivation uc ON u.id = uc.user_id
      WHERE f.user_id = ? AND f.status = 'pending'
      ORDER BY f.created_at DESC
    `);
    return stmt.all(userId) as FriendInfo[];
  }

  // 检查是否是好友
  isFriend(userId: string, friendId: string): boolean {
    const stmt = db.prepare(`
      SELECT id FROM friendships 
      WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = 'accepted'
    `);
    return !!stmt.get(userId, friendId, friendId, userId);
  }

  // 获取好友数量
  getFriendCount(userId: string): number {
    const stmt = db.prepare(`
      SELECT COUNT(*) as count FROM friendships 
      WHERE (user_id = ? OR friend_id = ?) AND status = 'accepted'
    `);
    return (stmt.get(userId, userId) as { count: number }).count;
  }

  // 拉黑用户（确保 blocker 始终是 user_id，以便 getBlockedList 查询正确）
  blockUser(userId: string, blockId: string): boolean {
    return withTransactionSync(() => {
      const existing = this.findFriendship(userId, blockId);
      if (existing) {
        db.prepare('DELETE FROM friendships WHERE id = ?').run(existing.id);
      }

      const id = uuidv4();
      const now = new Date().toISOString();
      const stmt = db.prepare(`
        INSERT INTO friendships (id, user_id, friend_id, status, created_at, updated_at)
        VALUES (?, ?, ?, 'blocked', ?, ?)
      `);
      stmt.run(id, userId, blockId, now, now);
      return true;
    });
  }

  // 取消拉黑
  unblockUser(userId: string, blockId: string): boolean {
    const stmt = db.prepare(`
      DELETE FROM friendships
      WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = 'blocked'
    `);
    const result = stmt.run(userId, blockId, blockId, userId);
    return result.changes > 0;
  }

  // 获取黑名单
  getBlockedList(userId: string): FriendInfo[] {
    const stmt = db.prepare(`
      SELECT f.*, u.username, u.nickname, u.avatar, uc.realm_level, uc.realm_name
      FROM friendships f
      JOIN users u ON f.friend_id = u.id
      JOIN user_cultivation uc ON u.id = uc.user_id
      WHERE f.user_id = ? AND f.status = 'blocked'
      ORDER BY f.created_at DESC
    `);
    return stmt.all(userId) as FriendInfo[];
  }

  // 检查是否被拉黑
  isBlocked(userId: string, targetId: string): boolean {
    const stmt = db.prepare(`
      SELECT id FROM friendships 
      WHERE user_id = ? AND friend_id = ? AND status = 'blocked'
    `);
    return !!stmt.get(targetId, userId);
  }
}

export const friendshipRepository = new FriendshipRepository();
