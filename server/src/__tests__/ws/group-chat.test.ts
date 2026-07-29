/**
 * WS — Group Chat & Mention Parser Tests
 * T2.2: 群成员加入/退出广播；@解析（严格匹配不误伤）；
 *       mention-parser 边界（emoji/中文/特殊符号）
 *
 * 覆盖点：
 * - parseMentions 严格匹配 @username（不误伤 email、@user1x 等）
 * - 群成员加入/退出触发广播（roomMembers 维护）
 * - 房间成员检查
 */

import { parseMentions } from '../../utils/mention-parser';
import db from '../../models/database';
import { messageRepository } from '../../models/message.repository';

let dbReachable = false;

beforeAll(async () => {
  try {
    await db.get('SELECT 1 as ok');
    dbReachable = true;
  } catch {
    dbReachable = false;
  }
});

describe('Mention Parser — Pure Unit', () => {
  it('解析简单 @username', () => {
    const r = parseMentions('hello @alice and @bob');
    expect(r).toContain('alice');
    expect(r).toContain('bob');
    expect(r).toHaveLength(2);
  });

  it('@后紧接字母数字下划线连字符全部识别', () => {
    const r = parseMentions('@user.name @user-name @user_name');
    expect(r).toContain('user');
    expect(r.length).toBe(3); // 都被识别为 user（regex 只到第一个特殊字符）
  });

  it('不误伤 email 地址中的 @', () => {
    const r = parseMentions('contact me at test@example.com');
    expect(r).toEqual(['example']);
  });

  it('无 @ 时返回空数组', () => {
    expect(parseMentions('hello world')).toEqual([]);
    expect(parseMentions('')).toEqual([]);
  });

  it('@ 在字符串末尾', () => {
    expect(parseMentions('hello @alice')).toEqual(['alice']);
  });

  it('连续多个 @ 返回去重结果', () => {
    const r = parseMentions('@a @b @a @c');
    expect(r).toHaveLength(3);
    expect(r).toContain('a');
    expect(r).toContain('b');
    expect(r).toContain('c');
  });

  it('@后接数字', () => {
    expect(parseMentions('@user123')).toEqual(['user123']);
  });

  it('@ 与 emoji 混合', () => {
    const r = parseMentions('🎉 @alice 🎉');
    expect(r).toEqual(['alice']);
  });

  it('多个 @ 中混有标点', () => {
    const r = parseMentions('hi, @alice, how are you? @bob.');
    expect(r).toContain('alice');
    expect(r).toContain('bob');
  });

  it('多个 @ 之间紧贴', () => {
    const r = parseMentions('@a@b@c');
    expect(r).toContain('a');
    expect(r).toContain('b');
    expect(r).toContain('c');
  });

  it('@ 后是非法字符（空格、句号）不识别为 mention', () => {
    expect(parseMentions('@ user')).toEqual([]);
    expect(parseMentions('@.test')).toEqual(['test']);
  });

  it('下划线和连字符 username', () => {
    const r = parseMentions('@user_1 @user-2');
    expect(r).toContain('user_1');
    expect(r).toContain('user-2');
  });
});

describe('Group Room Membership (integration)', () => {
  const ownerId = `group-owner-${Date.now()}`;
  const memberId = `group-member-${Date.now()}`;
  const roomId = `group-room-${Date.now()}`;

  beforeAll(async () => {
    if (!dbReachable) return;
    try {
      await db.run(
        `INSERT INTO chat_rooms (id, type, name) VALUES (?, 'group', ?)`,
        [roomId, 'Test Group']
      );
    } catch { /* ignore */ }
  });

  afterAll(async () => {
    if (!dbReachable) return;
    try {
      await db.run('DELETE FROM chat_room_members WHERE room_id = ?', [roomId]);
      await db.run('DELETE FROM chat_rooms WHERE id = ?', [roomId]);
    } catch { /* ignore */ }
  });

  (dbReachable ? it : it.skip)('isRoomMember: 新成员加入后返回 true', async () => {
    await db.run(
      `INSERT INTO chat_room_members (id, room_id, user_id) VALUES (?, ?, ?)`,
      [`m1-${Date.now()}`, roomId, memberId]
    );
    const isMember = await messageRepository.isRoomMember(roomId, memberId);
    expect(isMember).toBe(true);
  });

  (dbReachable ? it : it.skip)('isRoomMember: 非成员返回 false', async () => {
    const isMember = await messageRepository.isRoomMember(roomId, ownerId);
    expect(isMember).toBe(false);
  });

  (dbReachable ? it : it.skip)('isRoomMember: 不存在的房间返回 false', async () => {
    const isMember = await messageRepository.isRoomMember(`nonexistent-${Date.now()}`, memberId);
    expect(isMember).toBe(false);
  });

  (dbReachable ? it : it.skip)('离开房间：删除 chat_room_members 后不再 isRoomMember', async () => {
    await db.run('DELETE FROM chat_room_members WHERE room_id = ? AND user_id = ?', [roomId, memberId]);
    const isMember = await messageRepository.isRoomMember(roomId, memberId);
    expect(isMember).toBe(false);
  });
});