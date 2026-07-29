/**
 * 好友推荐服务
 *
 * 推荐评分（按权重）：
 * - 同境界：+30
 * - 同宗门：+50
 * - 互为好友的好友（二度好友）：+20
 * - 同城市/同地区：+10（暂未实现，留扩展位）
 */

import db from '../models/database';

export interface FriendRecommendation {
  user_id: string;
  nickname: string;
  username: string;
  avatar: string | null;
  realm_level: number;
  realm_name: string;
  total_qi: number;
  sect_id: string | null;
  sect_name: string | null;
  score: number;
  reason: string;
}

class FriendRecommendationService {
  /**
   * 获取推荐好友
   */
  async getRecommendations(userId: string, limit: number = 20): Promise<FriendRecommendation[]> {
    // 当前用户的画像
    const me = (await db.get(
      `SELECT u.id, uc.realm_level, uc.realm_name, sm.sect_id
       FROM users u
       LEFT JOIN user_cultivation uc ON u.id = uc.user_id
       LEFT JOIN sect_members sm ON u.id = sm.user_id
       WHERE u.id = ?`,
      [userId]
    )) as { id: string; realm_level: number | null; realm_name: string | null; sect_id: string | null } | undefined;
    if (!me) return [];

    // 候选：非自己、非已是好友或黑名单、未在请求中
    const candidates = (await db.all(
      `SELECT u.id as user_id, u.nickname, u.username, u.avatar,
              uc.realm_level, uc.realm_name, uc.total_qi,
              sm.sect_id, s.name as sect_name
       FROM users u
       LEFT JOIN user_cultivation uc ON u.id = uc.user_id
       LEFT JOIN sect_members sm ON u.id = sm.user_id
       LEFT JOIN sects s ON sm.sect_id = s.id
       WHERE u.id != ?
         AND NOT EXISTS(
           SELECT 1 FROM friendships f
           WHERE ((f.user_id = ? AND f.friend_id = u.id) OR (f.user_id = u.id AND f.friend_id = ?))
             AND f.status IN ('accepted', 'pending', 'blocked')
         )
       LIMIT 200`,
      [userId, userId, userId]
    )) as FriendRecommendation[];

    // 二度好友集合
    const secondDegreeFriends = new Set<string>();
    const myFriends = (await db.all(
      `SELECT CASE WHEN user_id = ? THEN friend_id ELSE user_id END as fid
       FROM friendships WHERE (user_id = ? OR friend_id = ?) AND status = 'accepted'`,
      [userId, userId, userId]
    )) as { fid: string }[];
    for (const f of myFriends) {
      const theirFriends = (await db.all(
        `SELECT CASE WHEN user_id = ? THEN friend_id ELSE user_id END as fid
         FROM friendships WHERE (user_id = ? OR friend_id = ?) AND status = 'accepted'
           AND CASE WHEN user_id = ? THEN friend_id ELSE user_id END != ?`,
        [f.fid, f.fid, f.fid, f.fid, userId]
      )) as { fid: string }[];
      for (const tf of theirFriends) secondDegreeFriends.add(tf.fid);
    }

    // 打分
    const scored: FriendRecommendation[] = candidates.map(c => {
      let score = 0;
      const reasons: string[] = [];

      if (c.realm_level !== null && me.realm_level !== null && Math.abs(c.realm_level - me.realm_level) <= 2) {
        score += 30;
        reasons.push('境界相近');
      }

      if (c.sect_id && me.sect_id && c.sect_id === me.sect_id) {
        score += 50;
        reasons.push('同门');
      } else if (c.sect_id && !me.sect_id) {
        score += 5;
      }

      if (secondDegreeFriends.has(c.user_id)) {
        score += 20;
        reasons.push('道友的好友');
      }

      // 基础分：所有用户默认 10
      score += 10;

      return {
        ...c,
        score,
        reason: reasons.length ? reasons.join('·') : '推荐道友',
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  }

  /**
   * 搜索用户（通过昵称/用户名）
   */
  async searchUsers(keyword: string, limit: number = 20): Promise<any[]> {
    return (await db.all(
      `SELECT u.id as user_id, u.nickname, u.username, u.avatar,
              uc.realm_level, uc.realm_name, uc.total_qi,
              sm.sect_id, s.name as sect_name
       FROM users u
       LEFT JOIN user_cultivation uc ON u.id = uc.user_id
       LEFT JOIN sect_members sm ON u.id = sm.user_id
       LEFT JOIN sects s ON sm.sect_id = s.id
       WHERE u.username LIKE ? OR u.nickname LIKE ?
       LIMIT ?`,
      [`%${keyword}%`, `%${keyword}%`, limit]
    )) as any[];
  }
}

export const friendRecommendationService = new FriendRecommendationService();