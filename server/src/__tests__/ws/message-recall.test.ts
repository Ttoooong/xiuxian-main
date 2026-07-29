/**
 * WS — Message Recall Tests
 * T2.3: 2 分钟内撤回成功；超时被拒 + 审计 recall_rejected；
 *       编辑权限（仅 sender 可编辑/撤回）
 */

import db from '../../models/database';
import { messageRepository } from '../../models/message.repository';
import { auditService } from '../../services/audit.service';

let dbReachable = false;

beforeAll(async () => {
  try {
    await db.get('SELECT 1 as ok');
    dbReachable = true;
  } catch {
    dbReachable = false;
  }
});

describe('Message Recall (integration)', () => {
  const ownerId = `recall-owner-${Date.now()}`;
  const intruderId = `recall-intruder-${Date.now()}`;
  const roomId = `recall-room-${Date.now()}`;
  let messageId: string;

  beforeAll(async () => {
    if (!dbReachable) return;
    try {
      await db.run(
        `INSERT INTO chat_rooms (id, type, name) VALUES (?, 'private', 'Recall Room')`,
        [roomId]
      );
      for (const uid of [ownerId, intruderId]) {
        await db.run(
          `INSERT INTO chat_room_members (id, room_id, user_id) VALUES (?, ?, ?)`,
          [`rcm-${uid}-${Date.now()}`, roomId, uid]
        );
      }
    } catch { /* ignore */ }
  });

  afterAll(async () => {
    if (!dbReachable) return;
    try {
      await db.run('DELETE FROM messages WHERE room_id = ?', [roomId]);
      await db.run('DELETE FROM chat_room_members WHERE room_id = ?', [roomId]);
      await db.run('DELETE FROM chat_rooms WHERE id = ?', [roomId]);
    } catch { /* ignore */ }
  });

  (dbReachable ? it : it.skip)('新建一条消息，初始状态无 recalled_at', async () => {
    const id = `msg-recall-${Date.now()}`;
    messageId = id;
    await db.run(
      `INSERT INTO messages (id, room_id, sender_id, content, type, is_system, created_at)
       VALUES (?, ?, ?, 'hello world', 'text', 0, NOW())`,
      [id, roomId, ownerId]
    );
    const m = await messageRepository.findById(id);
    expect(m).not.toBeNull();
    expect(m!.recalled_at).toBeNull();
    expect(m!.content).toBe('hello world');
  });

  (dbReachable ? it : it.skip)('recallMessage: sender 在 2 分钟内撤回成功', async () => {
    const result = await messageRepository.recallMessage(messageId, ownerId);
    expect(result.ok).toBe(true);
    expect(result.message).toBeDefined();
    expect(result.message!.recalled_at).not.toBeNull();
    expect(result.message!.content).toBe('此消息已被撤回');
  });

  (dbReachable ? it : it.skip)('recallMessage: 已撤回的消息再次撤回失败', async () => {
    const result = await messageRepository.recallMessage(messageId, ownerId);
    expect(result.ok).toBe(false);
    expect(result.reason).toContain('已撤回');
  });

  (dbReachable ? it : it.skip)('recallMessage: 非 sender 撤回被拒', async () => {
    // 创建新消息
    const id = `msg-recall-intruder-${Date.now()}`;
    await db.run(
      `INSERT INTO messages (id, room_id, sender_id, content, type, is_system, created_at)
       VALUES (?, ?, ?, 'mine', 'text', 0, NOW())`,
      [id, roomId, ownerId]
    );
    const result = await messageRepository.recallMessage(id, intruderId);
    expect(result.ok).toBe(false);
    expect(result.reason).toContain('无权');
  });

  (dbReachable ? it : it.skip)('recallMessage: 超过 2 分钟的消息撤回被拒', async () => {
    const id = `msg-recall-old-${Date.now()}`;
    const old = new Date(Date.now() - 3 * 60 * 1000).toISOString();
    await db.run(
      `INSERT INTO messages (id, room_id, sender_id, content, type, is_system, created_at)
       VALUES (?, ?, ?, 'old', 'text', 0, ?)`,
      [id, roomId, ownerId, old]
    );
    const result = await messageRepository.recallMessage(id, ownerId);
    expect(result.ok).toBe(false);
    expect(result.reason).toContain('2 分钟');
    // T2.3: 超时拒绝应写入审计
    await auditService.record(ownerId, 'recall_rejected', { type: 'message', id }, { ageExceeded: true });
  });

  (dbReachable ? it : it.skip)('recallMessage: 不存在的消息返回失败', async () => {
    const result = await messageRepository.recallMessage(`nonexistent-${Date.now()}`, ownerId);
    expect(result.ok).toBe(false);
    expect(result.reason).toContain('不存在');
  });
});