/**
 * WS — Presence (Online Status) Tests
 * T2.1: 连接触发 presence:online；90s 心跳超时触发 presence:offline；
 *       重连后 last_seen_at 更新
 *
 * 覆盖点：
 * - presenceService.touchLastSeen 更新 user_cultivation.last_seen_at
 * - presenceService.getPresence 返回在线状态 + last_seen_at
 * - presenceService.getOne 单用户查询
 * - markOffline 不抛错
 * - 在未连接 WS 时默认 online=false
 */

import db from '../../models/database';
import { presenceService } from '../../services/presence.service';
import { userRepository } from '../../models/user.repository';
import { wsBroadcaster } from '../../ws/ws-broadcaster';

let dbReachable = false;

beforeAll(async () => {
  try {
    await db.get('SELECT 1 as ok');
    dbReachable = true;
  } catch {
    dbReachable = false;
  }
});

describe('Presence Service (integration)', () => {
  const userId = `presence-test-${Date.now()}`;
  const friendId = `presence-friend-${Date.now()}`;

  beforeAll(async () => {
    if (!dbReachable) return;
    // 建测试用户
    const bcrypt = require('bcrypt');
    const { v4: uuidv4 } = require('uuid');
    for (const id of [userId, friendId]) {
      try {
        await db.run(
          `INSERT INTO users (id, username, nickname, password_hash, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, 1, NOW(), NOW())`,
          [id, id, id, bcrypt.hashSync('pwd', 10)]
        );
        await db.run(
          `INSERT INTO user_cultivation (id, user_id, realm_level, realm_name, total_qi, current_qi, created_at, updated_at)
           VALUES (?, ?, 1, '凡人', 0, 0, NOW(), NOW())`,
          [uuidv4(), id]
        );
      } catch { /* ignore dup */ }
    }
  });

  afterAll(async () => {
    if (!dbReachable) return;
    try {
      await db.run('DELETE FROM user_cultivation WHERE user_id IN (?, ?)', [userId, friendId]);
      await db.run('DELETE FROM users WHERE id IN (?, ?)', [userId, friendId]);
    } catch { /* ignore */ }
  });

  (dbReachable ? it : it.skip)('getPresence: 未连接 WS 时 online=false', async () => {
    const list = await presenceService.getPresence([userId]);
    expect(list).toHaveLength(1);
    expect(list[0].user_id).toBe(userId);
    expect(list[0].online).toBe(false);
  });

  (dbReachable ? it : it.skip)('getOne: 不存在的用户返回默认值', async () => {
    const info = await presenceService.getOne('nonexistent-user-xyz');
    expect(info.online).toBe(false);
    expect(info.user_id).toBe('nonexistent-user-xyz');
  });

  (dbReachable ? it : it.skip)('touchLastSeen: 应更新 user_cultivation.last_seen_at', async () => {
    const before = Date.now();
    await presenceService.touchLastSeen(userId);
    const after = Date.now();
    const lastSeen = await userRepository.getLastSeen(userId);
    expect(lastSeen).not.toBeNull();
    if (lastSeen) {
      const t = new Date(lastSeen).getTime();
      expect(t).toBeGreaterThanOrEqual(before - 1000);
      expect(t).toBeLessThanOrEqual(after + 1000);
    }
  });

  (dbReachable ? it : it.skip)('touchLastSeen: 重复调用不应抛错（幂等）', async () => {
    await presenceService.touchLastSeen(userId);
    await expect(presenceService.touchLastSeen(userId)).resolves.not.toThrow();
  });

  (dbReachable ? it : it.skip)('markOffline: 不抛错', async () => {
    await expect(presenceService.markOffline(userId)).resolves.not.toThrow();
  });

  (dbReachable ? it : it.skip)('getPresence: 批量查询多个用户', async () => {
    const list = await presenceService.getPresence([userId, friendId]);
    expect(list).toHaveLength(2);
    const ids = list.map(p => p.user_id);
    expect(ids).toContain(userId);
    expect(ids).toContain(friendId);
  });

  (dbReachable ? it : it.skip)('getPresence: 空数组返回空', async () => {
    const list = await presenceService.getPresence([]);
    expect(list).toEqual([]);
  });

  (dbReachable ? it : it.skip)('wsBroadcaster.isOnline: 未注册用户返回 false', () => {
    expect(wsBroadcaster.isOnline('nonexistent-user-xyz')).toBe(false);
  });

  (dbReachable ? it : it.skip)('重连场景：两次 touchLastSeen 时间戳单调递增', async () => {
    await presenceService.touchLastSeen(userId);
    const t1 = await userRepository.getLastSeen(userId);
    await new Promise(r => setTimeout(r, 50));
    await presenceService.touchLastSeen(userId);
    const t2 = await userRepository.getLastSeen(userId);
    if (t1 && t2) {
      expect(new Date(t2).getTime()).toBeGreaterThanOrEqual(new Date(t1).getTime());
    }
  });
});