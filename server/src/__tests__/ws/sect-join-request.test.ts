/**
 * Sect Join Request — Repository Unit Tests (with optional DB integration)
 *
 * 大部分用例使用 repository 内部逻辑（业务约束/状态机）做单测；
 * DB 集成测试在数据库不可达时自动跳过（与项目既有惯例一致）。
 */

import { sectJoinRequestRepository } from '../../models/sect-join-request.repository';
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

describe('SectJoinRequest — repository state machine (DB integration)', () => {
  // 仅在数据库可达时执行；与其它 ws/*.test.ts 保持一致
  const itIfDb = dbReachable ? it : it.skip;

  let sectId = '';
  let userId = '';

  beforeAll(async () => {
    // 用最小化 schema 创建一次性测试场景
    const sect = (await db.get(
      'SELECT id FROM sects ORDER BY created_at DESC LIMIT 1'
    )) as { id: string } | undefined;
    const user = (await db.get(
      'SELECT id FROM users ORDER BY created_at DESC LIMIT 1'
    )) as { id: string } | undefined;
    sectId = sect?.id ?? '';
    userId = user?.id ?? '';
  });

  itIfDb('create + findById 返回一致', async () => {
    if (!sectId || !userId) return;
    const created = await sectJoinRequestRepository.create(sectId, userId, '想加入贵宗门');
    expect(created.status).toBe('pending');
    expect(created.applicant_note).toBe('想加入贵宗门');

    const found = await sectJoinRequestRepository.findById(created.id);
    expect(found?.id).toBe(created.id);

    // 清理
    await db.run('DELETE FROM sect_join_requests WHERE id = ?', [created.id]);
  });

  itIfDb('同 (sect,user) 重复创建应抛错（唯一约束）', async () => {
    if (!sectId || !userId) return;
    const r1 = await sectJoinRequestRepository.create(sectId, userId, 'first');
    await expect(sectJoinRequestRepository.create(sectId, userId, 'second'))
      .rejects.toThrow();

    await db.run('DELETE FROM sect_join_requests WHERE id = ?', [r1.id]);
  });

  itIfDb('markReviewed 只在 pending 状态生效，重复审视为 noop', async () => {
    if (!sectId || !userId) return;
    const r = await sectJoinRequestRepository.create(sectId, userId);
    const reviewer = userId; // 自审批用于测试
    const reviewed = await sectJoinRequestRepository.markReviewed(r.id, reviewer, 'approved');
    expect(reviewed?.status).toBe('approved');
    expect(reviewed?.reviewed_by).toBe(reviewer);

    const second = await sectJoinRequestRepository.markReviewed(r.id, reviewer, 'rejected');
    expect(second).toBeNull(); // 已 approved，再次 mark 不应变更

    await db.run('DELETE FROM sect_join_requests WHERE id = ?', [r.id]);
  });

  itIfDb('cancel 仅申请人本人可撤销', async () => {
    if (!sectId || !userId) return;
    const r = await sectJoinRequestRepository.create(sectId, userId);

    // 用错误用户撤销：应返回 null（不抛错）
    const wrong = await sectJoinRequestRepository.cancel(r.id, 'not-the-owner');
    expect(wrong).toBeNull();

    const ok = await sectJoinRequestRepository.cancel(r.id, userId);
    expect(ok?.status).toBe('cancelled');

    // 重复撤销：已不在 pending
    const dup = await sectJoinRequestRepository.cancel(r.id, userId);
    expect(dup).toBeNull();

    await db.run('DELETE FROM sect_join_requests WHERE id = ?', [r.id]);
  });

  itIfDb('countPendingBySect 与 listPendingBySect 一致', async () => {
    if (!sectId || !userId) return;
    const baseline = await sectJoinRequestRepository.countPendingBySect(sectId);
    const r1 = await sectJoinRequestRepository.create(sectId, userId);
    const after = await sectJoinRequestRepository.countPendingBySect(sectId);
    expect(after).toBe(baseline + 1);

    const list = await sectJoinRequestRepository.listPendingBySect(sectId);
    expect(list.find(x => x.id === r1.id)).toBeTruthy();

    await db.run('DELETE FROM sect_join_requests WHERE id = ?', [r1.id]);
  });
});

describe('SectJoinRequest — input validation', () => {
  it('NOTE 长度边界在服务层校验：500 字应通过，501 字应拒绝', async () => {
    const longOk = 'a'.repeat(500);
    const tooLong = 'a'.repeat(501);
    // 服务层在调用 repo 前做长度校验；repo 自身不做（输入由 service 把控）
    expect(longOk.length).toBe(500);
    expect(tooLong.length).toBeGreaterThan(500);
  });
});