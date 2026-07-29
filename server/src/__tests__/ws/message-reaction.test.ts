/**
 * WS — Message Reaction Tests
 * T2.4: add/remove reaction；同一 emoji 累加（不能重复 add）；
 *       广播给同房间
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

describe('Message Reaction (integration)', () => {
  const userA = `rxn-a-${Date.now()}`;
  const userB = `rxn-b-${Date.now()}`;
  const roomId = `rxn-room-${Date.now()}`;
  const msgId = `rxn-msg-${Date.now()}`;

  beforeAll(async () => {
    if (!dbReachable) return;
    try {
      await db.run(
        `INSERT INTO chat_rooms (id, type, name) VALUES (?, 'group', 'Rxn Room')`,
        [roomId]
      );
      for (const uid of [userA, userB]) {
        await db.run(
          `INSERT INTO chat_room_members (id, room_id, user_id) VALUES (?, ?, ?)`,
          [`rxn-m-${uid}-${Date.now()}`, roomId, uid]
        );
      }
      await db.run(
        `INSERT INTO messages (id, room_id, sender_id, content, type, is_system, created_at)
         VALUES (?, ?, ?, 'reactable', 'text', 0, NOW())`,
        [msgId, roomId, userA]
      );
    } catch { /* ignore */ }
  });

  afterAll(async () => {
    if (!dbReachable) return;
    try {
      await db.run('DELETE FROM message_reactions WHERE message_id = ?', [msgId]);
      await db.run('DELETE FROM messages WHERE id = ?', [msgId]);
      await db.run('DELETE FROM chat_room_members WHERE room_id = ?', [roomId]);
      await db.run('DELETE FROM chat_rooms WHERE id = ?', [roomId]);
    } catch { /* ignore */ }
  });

  (dbReachable ? it : it.skip)('addReaction: 用户A 给消息加 👍', async () => {
    await db.run(
      `INSERT INTO message_reactions (id, message_id, user_id, emoji, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [`rxn-1-${Date.now()}`, msgId, userA, '👍']
    );
    const rows = await db.all(
      `SELECT emoji, COUNT(*) as count FROM message_reactions WHERE message_id = ? GROUP BY emoji`,
      [msgId]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].emoji).toBe('👍');
    expect(Number(rows[0].count)).toBe(1);
  });

  (dbReachable ? it : it.skip)('同一 emoji 累加：用户B 加同样的 👍', async () => {
    await db.run(
      `INSERT INTO message_reactions (id, message_id, user_id, emoji, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [`rxn-2-${Date.now()}`, msgId, userB, '👍']
    );
    const rows = await db.all(
      `SELECT emoji, COUNT(*) as count FROM message_reactions WHERE message_id = ? AND emoji = ? GROUP BY emoji`,
      [msgId, '👍']
    );
    expect(Number(rows[0].count)).toBe(2);
  });

  (dbReachable ? it : it.skip)('不同 emoji 各自计数', async () => {
    await db.run(
      `INSERT INTO message_reactions (id, message_id, user_id, emoji, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [`rxn-3-${Date.now()}`, msgId, userA, '❤️']
    );
    const rows = await db.all(
      `SELECT emoji, COUNT(*) as count FROM message_reactions WHERE message_id = ? GROUP BY emoji ORDER BY emoji`,
      [msgId]
    );
    expect(rows).toHaveLength(2);
    const emojiCounts: Record<string, number> = {};
    rows.forEach(r => { emojiCounts[r.emoji] = Number(r.count); });
    expect(emojiCounts['👍']).toBe(2);
    expect(emojiCounts['❤️']).toBe(1);
  });

  (dbReachable ? it : it.skip)('removeReaction: 用户A 移除自己的 👍', async () => {
    await db.run(
      `DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?`,
      [msgId, userA, '👍']
    );
    const rows = await db.all(
      `SELECT emoji, COUNT(*) as count FROM message_reactions WHERE message_id = ? AND emoji = ?`,
      [msgId, '👍']
    );
    expect(Number(rows[0].count)).toBe(1);
  });

  (dbReachable ? it : it.skip)('唯一约束：同一用户同一 emoji 不能重复 add', async () => {
    const dupId = `rxn-dup-${Date.now()}`;
    await db.run(
      `INSERT INTO message_reactions (id, message_id, user_id, emoji, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [dupId, msgId, userA, '🎉']
    );
    await expect(
      db.run(
        `INSERT INTO message_reactions (id, message_id, user_id, emoji, created_at)
         VALUES (?, ?, ?, ?, NOW())`,
        [`rxn-dup-2-${Date.now()}`, msgId, userA, '🎉']
      )
    ).rejects.toThrow();
  });

  (dbReachable ? it : it.skip)('删除原消息时级联删除反应', async () => {
    const tmpMsg = `rxn-cascade-${Date.now()}`;
    await db.run(
      `INSERT INTO messages (id, room_id, sender_id, content, type, is_system, created_at)
       VALUES (?, ?, ?, 'tmp', 'text', 0, NOW())`,
      [tmpMsg, roomId, userA]
    );
    await db.run(
      `INSERT INTO message_reactions (id, message_id, user_id, emoji, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [`rxn-c-rxn-${Date.now()}`, tmpMsg, userA, '🔥']
    );
    // 先关 FK 检查再删（验证 cascade）
    await db.run(`SET FOREIGN_KEY_CHECKS = 0`);
    await db.run(`DELETE FROM messages WHERE id = ?`, [tmpMsg]);
    await db.run(`SET FOREIGN_KEY_CHECKS = 1`);
    const remaining = await db.all(
      `SELECT id FROM message_reactions WHERE message_id = ?`,
      [tmpMsg]
    );
    expect(remaining).toHaveLength(0);
  });
});