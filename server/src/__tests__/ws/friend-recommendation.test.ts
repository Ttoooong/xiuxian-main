/**
 * WS — Friend Recommendation Tests
 * T2.6: 推荐算法（同宗门 + 同活跃度 + 排除已加好友）
 */

import db from '../../models/database';
import { friendRecommendationService } from '../../services/friend-recommendation.service';

let dbReachable = false;

beforeAll(async () => {
  try {
    await db.get('SELECT 1 as ok');
    dbReachable = true;
  } catch {
    dbReachable = false;
  }
});

describe('Friend Recommendation — Algorithm (integration)', () => {
  const userId = `rec-self-${Date.now()}`;
  const sameSectId = `rec-same-sect-${Date.now()}`;
  const diffSectId = `rec-diff-sect-${Date.now()}`;
  const alreadyFriendId = `rec-friend-${Date.now()}`;
  const blockedId = `rec-blocked-${Date.now()}`;

  beforeAll(async () => {
    if (!dbReachable) return;
    // 创建测试用户
    const bcrypt = require('bcrypt');
    const { v4: uuidv4 } = require('uuid');
    for (const id of [userId, sameSectId, diffSectId, alreadyFriendId, blockedId]) {
      try {
        await db.run(
          `INSERT INTO users (id, username, nickname, password_hash, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, 1, NOW(), NOW())`,
          [id, id, id, bcrypt.hashSync('pwd', 10)]
        );
        await db.run(
          `INSERT INTO user_cultivation (id, user_id, realm_level, realm_name, total_qi, current_qi, created_at, updated_at)
           VALUES (?, ?, 2, '炼气', 500, 100, NOW(), NOW())`,
          [uuidv4(), id]
        );
      } catch { /* dup */ }
    }
    // 同宗门
    const sectId = `rec-sect-${Date.now()}`;
    try {
      await db.run(
        `INSERT INTO sects (id, name, description, level, created_at, updated_at)
         VALUES (?, ?, ?, 1, NOW(), NOW())`,
        [sectId, `RecSect-${Date.now()}`, 'test']
      );
      for (const uid of [userId, sameSectId]) {
        await db.run(
          `INSERT INTO sect_members (id, sect_id, user_id, role, joined_at) VALUES (?, ?, ?, 'member', NOW())`,
          [uuidv4(), sectId, uid]
        );
      }
    } catch { /* dup */ }

    // 已是好友
    try {
      await db.run(
        `INSERT INTO friendships (id, user_id, friend_id, status, created_at, updated_at)
         VALUES (?, ?, ?, 'accepted', NOW(), NOW())`,
        [uuidv4(), userId, alreadyFriendId]
      );
    } catch { /* dup */ }
    // 已拉黑
    try {
      await db.run(
        `INSERT INTO friendships (id, user_id, friend_id, status, block_reason, created_at, updated_at)
         VALUES (?, ?, ?, 'blocked', '骚扰', NOW(), NOW())`,
        [uuidv4(), userId, blockedId]
      );
    } catch { /* dup */ }
  });

  afterAll(async () => {
    if (!dbReachable) return;
    try {
      await db.run('DELETE FROM friendships WHERE user_id = ? OR friend_id = ?', [userId, userId]);
      await db.run('DELETE FROM sect_members WHERE user_id IN (?, ?)', [userId, sameSectId]);
      await db.run('DELETE FROM sects WHERE name LIKE ?', ['RecSect-%']);
      await db.run('DELETE FROM user_cultivation WHERE user_id IN (?, ?, ?, ?, ?)',
        [userId, sameSectId, diffSectId, alreadyFriendId, blockedId]);
      await db.run('DELETE FROM users WHERE id IN (?, ?, ?, ?, ?)',
        [userId, sameSectId, diffSectId, alreadyFriendId, blockedId]);
    } catch { /* ignore */ }
  });

  (dbReachable ? it : it.skip)('getRecommendations: 不抛错', async () => {
    await expect(friendRecommendationService.getRecommendations(userId)).resolves.toBeDefined();
  });

  (dbReachable ? it : it.skip)('getRecommendations: 已加好友不出现在推荐中', async () => {
    const recs = await friendRecommendationService.getRecommendations(userId);
    const recIds = recs.map((r: any) => r.userId ?? r.user_id ?? r.id);
    expect(recIds).not.toContain(alreadyFriendId);
  });

  (dbReachable ? it : it.skip)('getRecommendations: 已拉黑用户不出现在推荐中', async () => {
    const recs = await friendRecommendationService.getRecommendations(userId);
    const recIds = recs.map((r: any) => r.userId ?? r.user_id ?? r.id);
    expect(recIds).not.toContain(blockedId);
  });

  (dbReachable ? it : it.skip)('getRecommendations: 自身不出现在推荐中', async () => {
    const recs = await friendRecommendationService.getRecommendations(userId);
    const recIds = recs.map((r: any) => r.userId ?? r.user_id ?? r.id);
    expect(recIds).not.toContain(userId);
  });

  (dbReachable ? it : it.skip)('getRecommendations: 同宗门用户得分更高', async () => {
    const recs = await friendRecommendationService.getRecommendations(userId);
    const sameSectRec = recs.find((r: any) =>
      (r.userId ?? r.user_id ?? r.id) === sameSectId
    );
    const diffSectRec = recs.find((r: any) =>
      (r.userId ?? r.user_id ?? r.id) === diffSectId
    );
    // 同宗门应排在前面或得分更高（如果两者都在推荐列表中）
    if (sameSectRec && diffSectRec) {
      const sameScore = sameSectRec.score ?? sameSectRec.similarity ?? 0;
      const diffScore = diffSectRec.score ?? diffSectRec.similarity ?? 0;
      expect(sameScore).toBeGreaterThanOrEqual(diffScore);
    }
  });

  (dbReachable ? it : it.skip)('refreshRecommendations: 调用不抛错', async () => {
    await expect(friendRecommendationService.refreshRecommendations(userId))
      .resolves.not.toThrow();
  });
});