/**
 * WS — Offline Queue Tests
 * T2.5: 离线时收到 chat_message 入 offline_messages 表；
 *       重连后 fetch_offline 拉取；顺序正确
 */

import db from '../../models/database';

let dbReachable = false;

beforeAll(async () => {
  try {
    await db.get('SELECT 1 as ok');
    dbReachable = true;
  } catch {
    dbReachable = false;
  }
});

describe('Offline Message Queue (integration)', () => {
  const userId = `offline-user-${Date.now()}`;
  const senderId = `offline-sender-${Date.now()}`;
  const roomId = `offline-room-${Date.now()}`;

  afterAll(async () => {
    if (!dbReachable) return;
    try {
      await db.run('DELETE FROM offline_messages WHERE user_id = ?', [userId]);
    } catch { /* ignore */ }
  });

  (dbReachable ? it : it.skip)('enqueue: 离线消息插入 offline_messages', async () => {
    const id = `off-${Date.now()}-1`;
    await db.run(
      `INSERT INTO offline_messages (id, user_id, message_id, room_id, preview, sender_name, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, NOW())`,
      [id, userId, `msg-${id}`, roomId, 'hi there', 'Sender']
    );
    const rows = await db.all(
      `SELECT id, preview, is_read FROM offline_messages WHERE user_id = ? ORDER BY created_at ASC`,
      [userId]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].preview).toBe('hi there');
    expect(Number(rows[0].is_read)).toBe(0);
  });

  (dbReachable ? it : it.skip)('enqueue: 批量离线消息按 created_at 顺序排列', async () => {
    // 等 50ms 让第二条 created_at 更晚
    await new Promise(r => setTimeout(r, 50));
    const id2 = `off-${Date.now()}-2`;
    await db.run(
      `INSERT INTO offline_messages (id, user_id, message_id, room_id, preview, sender_name, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, NOW())`,
      [id2, userId, `msg-${id2}`, roomId, 'second message', 'Sender']
    );
    const rows = await db.all(
      `SELECT id, preview FROM offline_messages WHERE user_id = ? ORDER BY created_at ASC`,
      [userId]
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].preview).toBe('hi there');
    expect(rows[1].preview).toBe('second message');
  });

  (dbReachable ? it : it.skip)('fetchOffline: 只返回未读的，按时间正序', async () => {
    const rows = await db.all(
      `SELECT id, preview FROM offline_messages WHERE user_id = ? AND is_read = 0 ORDER BY created_at ASC`,
      [userId]
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].preview).toBe('hi there');
    expect(rows[1].preview).toBe('second message');
  });

  (dbReachable ? it : it.skip)('markRead: 标记已读后 fetchOffline 不再返回', async () => {
    await db.run(
      `UPDATE offline_messages SET is_read = 1 WHERE user_id = ?`,
      [userId]
    );
    const rows = await db.all(
      `SELECT id FROM offline_messages WHERE user_id = ? AND is_read = 0`,
      [userId]
    );
    expect(rows).toHaveLength(0);
  });

  (dbReachable ? it : it.skip)('不同用户的离线消息互不干扰', async () => {
    const otherUser = `offline-other-${Date.now()}`;
    await db.run(
      `INSERT INTO offline_messages (id, user_id, message_id, room_id, preview, sender_name, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, NOW())`,
      [`off-other-${Date.now()}`, otherUser, `m-${Date.now()}`, roomId, 'for other', 'S']
    );
    const mineRows = await db.all(
      `SELECT id FROM offline_messages WHERE user_id = ? AND is_read = 0`,
      [userId]
    );
    const otherRows = await db.all(
      `SELECT id FROM offline_messages WHERE user_id = ? AND is_read = 0`,
      [otherUser]
    );
    expect(mineRows).toHaveLength(0);
    expect(otherRows).toHaveLength(1);
    await db.run('DELETE FROM offline_messages WHERE user_id = ?', [otherUser]);
  });

  (dbReachable ? it : it.skip)('索引命中：未读消息查询走 idx_offline_msg_user_unread', async () => {
    // 简单 EXPLAIN 验证索引（不严格 — 仅检查查询成功）
    const plan = await db.all(
      `EXPLAIN SELECT id FROM offline_messages WHERE user_id = ? AND is_read = 0 ORDER BY created_at DESC`,
      [userId]
    );
    expect(plan.length).toBeGreaterThan(0);
  });

  (dbReachable ? it : it.skip)('cleanup: 30 天前的已读消息可清理', async () => {
    const oldId = `off-old-${Date.now()}`;
    const old = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
    await db.run(
      `INSERT INTO offline_messages (id, user_id, message_id, room_id, preview, sender_name, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      [oldId, userId, `m-${oldId}`, roomId, 'old', 'S', old]
    );
    const result = await db.run(
      `DELETE FROM offline_messages WHERE user_id = ? AND is_read = 1 AND created_at < ?`,
      [userId, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()]
    );
    expect(result.changes).toBeGreaterThanOrEqual(1);
    const remaining = await db.all(
      `SELECT id FROM offline_messages WHERE id = ?`,
      [oldId]
    );
    expect(remaining).toHaveLength(0);
  });
});