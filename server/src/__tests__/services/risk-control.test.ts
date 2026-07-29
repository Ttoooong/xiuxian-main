// 风控服务单元测试（T7.1）
// 覆盖：recordEvent / isBlocked / check 三条规则（payment_failure / login_failure / sms_verification）

// Mock 数据库
jest.mock('../../models/database', () => {
  const mockDb = {
    run: jest.fn().mockResolvedValue({ affectedRows: 1, insertId: 0, changes: 1 }),
    get: jest.fn().mockResolvedValue(null),
    all: jest.fn().mockResolvedValue([]),
    exec: jest.fn(),
  };
  return {
    __esModule: true,
    default: mockDb,
    initDatabaseAsync: jest.fn(),
    initBaseData: jest.fn(),
    saveDatabase: jest.fn(),
  };
});

import db from '../../models/database';
import { riskControlService } from '../../services/risk_control.service';

const mockDb = db as unknown as {
  run: jest.Mock;
  get: jest.Mock;
  all: jest.Mock;
  exec: jest.Mock;
};

function resetMocks() {
  mockDb.run.mockReset();
  mockDb.get.mockReset();
  mockDb.all.mockReset();
  // 默认返回值
  mockDb.run.mockResolvedValue({ affectedRows: 1, insertId: 0, changes: 1 });
  mockDb.get.mockResolvedValue(null);
}

describe('riskControlService（风控）', () => {
  beforeEach(() => {
    resetMocks();
  });

  // ---- recordEvent ----
  describe('recordEvent', () => {
    it('应向 risk_events 表插入事件', async () => {
      await riskControlService.recordEvent('user-123', 'payment_failure');

      expect(mockDb.run).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO risk_events'),
        expect.arrayContaining(['user-123', 'payment_failure']),
      );
    });

    it('记录失败不抛错（不阻塞主流程）', async () => {
      mockDb.run.mockRejectedValueOnce(new Error('DB down'));

      await expect(
        riskControlService.recordEvent('user-123', 'payment_failure'),
      ).resolves.toBeUndefined();
    });
  });

  // ---- isBlocked ----
  describe('isBlocked', () => {
    it('未过期 block → true', async () => {
      mockDb.get.mockResolvedValueOnce({
        blocked_key: 'user-123',
        rule_name: 'payment_failure',
        expires_at: new Date(Date.now() + 1000 * 60 * 10).toISOString(),
      });

      expect(await riskControlService.isBlocked('user-123')).toBe(true);
    });

    it('查询返回 null → false', async () => {
      mockDb.get.mockResolvedValueOnce(null);

      expect(await riskControlService.isBlocked('user-123')).toBe(false);
    });

    it('查询参数含 expires_at > 当前时间', async () => {
      mockDb.get.mockResolvedValueOnce(null);
      await riskControlService.isBlocked('user-123');

      const callArgs = mockDb.get.mock.calls[0];
      expect(callArgs[0]).toContain('expires_at >');
      expect(callArgs[1][0]).toBe('user-123');
      expect(new Date(callArgs[1][1]).getTime()).toBeLessThanOrEqual(Date.now());
    });
  });

  // ---- check ----
  describe('check', () => {
    it('未被锁 + 计数低 → allowed', async () => {
      // 第一次 get: isBlocked 返回 null
      mockDb.get.mockResolvedValueOnce(null);
      // 第二次 get: 计数查询，返回 1 次（小于 maxAttempts=3）
      mockDb.get.mockResolvedValueOnce({ cnt: 1 });

      const result = await riskControlService.check('user-123', 'payment_failure');
      expect(result.allowed).toBe(true);
      expect(result.reason).toBeUndefined();
    });

    it('已被锁 → allowed=false, reason 含锁定提示', async () => {
      mockDb.get.mockResolvedValueOnce({
        blocked_key: 'user-123',
        expires_at: new Date(Date.now() + 1000 * 60).toISOString(),
      });

      const result = await riskControlService.check('user-123', 'payment_failure');
      expect(result.allowed).toBe(false);
      expect(result.reason).toBeTruthy();
      // 不应触发第二次计数查询
      expect(mockDb.get).toHaveBeenCalledTimes(1);
    });

    it('未被锁 + 计数达到 maxAttempts → 触发锁定 + allowed=false', async () => {
      mockDb.get.mockResolvedValueOnce(null); // isBlocked
      mockDb.get.mockResolvedValueOnce({ cnt: 3 }); // count == maxAttempts

      const result = await riskControlService.check('user-123', 'payment_failure');
      expect(result.allowed).toBe(false);
      expect(result.reason).toBeTruthy();

      // 应写入 risk_blocks
      expect(mockDb.run).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO risk_blocks'),
        expect.arrayContaining(['user-123', 'payment_failure']),
      );
    });

    it('未被锁 + 计数刚好等于 maxAttempts - 1 → 仍 allowed', async () => {
      mockDb.get.mockResolvedValueOnce(null); // isBlocked
      mockDb.get.mockResolvedValueOnce({ cnt: 2 }); // count < 3

      const result = await riskControlService.check('user-123', 'payment_failure');
      expect(result.allowed).toBe(true);
      // 不应写 risk_blocks
      expect(mockDb.run).not.toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO risk_blocks'),
        expect.anything(),
      );
    });

    it('未知 eventType → allowed（无规则匹配）', async () => {
      mockDb.get.mockResolvedValueOnce(null); // isBlocked

      const result = await riskControlService.check('user-123', 'unknown_event');
      expect(result.allowed).toBe(true);
      // 不应触发计数查询
      expect(mockDb.get).toHaveBeenCalledTimes(1);
    });

    it('login_failure 规则窗口 15min / maxAttempts 5', async () => {
      mockDb.get.mockResolvedValueOnce(null);
      mockDb.get.mockResolvedValueOnce({ cnt: 5 });

      const result = await riskControlService.check('user-123', 'login_failure');
      expect(result.allowed).toBe(false);

      // 检查 SQL 参数中 windowMs 在 15min 内
      const countCallArgs = mockDb.get.mock.calls[1];
      const windowStart = new Date(countCallArgs[1][2]);
      const diff = Date.now() - windowStart.getTime();
      expect(diff).toBeGreaterThanOrEqual(15 * 60 * 1000 - 1000); // 容差
      expect(diff).toBeLessThanOrEqual(15 * 60 * 1000 + 1000);
    });

    it('sms_verification 规则窗口 1h / maxAttempts 10', async () => {
      mockDb.get.mockResolvedValueOnce(null);
      mockDb.get.mockResolvedValueOnce({ cnt: 9 });

      const result = await riskControlService.check('user-123', 'sms_verification');
      expect(result.allowed).toBe(true);
    });

    it('触发锁定时 expires_at 在未来 blockDurationMs 毫秒', async () => {
      mockDb.get.mockResolvedValueOnce(null); // isBlocked
      mockDb.get.mockResolvedValueOnce({ cnt: 3 }); // 触发

      const beforeMs = Date.now();
      await riskControlService.check('user-123', 'payment_failure');
      const afterMs = Date.now();

      // 找到 risk_blocks 写入调用
      const blockCall = mockDb.run.mock.calls.find(call =>
        typeof call[0] === 'string' && call[0].includes('INSERT INTO risk_blocks'),
      );
      expect(blockCall).toBeDefined();
      const expiresAt = new Date(blockCall![1][2]).getTime();
      // blockDurationMs = 30 * 60 * 1000 for payment_failure
      expect(expiresAt).toBeGreaterThanOrEqual(beforeMs + 30 * 60 * 1000);
      expect(expiresAt).toBeLessThanOrEqual(afterMs + 30 * 60 * 1000 + 100);
    });

    it('计数为 null/0 时 → allowed', async () => {
      mockDb.get.mockResolvedValueOnce(null); // isBlocked
      mockDb.get.mockResolvedValueOnce(null); // count null

      const result = await riskControlService.check('user-123', 'payment_failure');
      expect(result.allowed).toBe(true);
    });
  });

  // ---- 集成场景 ----
  describe('集成场景', () => {
    it('连续 3 次 check（payment_failure）→ 第 4 次被拒', async () => {
      // 第 1 次: 未锁 + 计数 0 → allowed
      mockDb.get.mockResolvedValueOnce(null);
      mockDb.get.mockResolvedValueOnce({ cnt: 0 });

      const r1 = await riskControlService.check('user-1', 'payment_failure');
      expect(r1.allowed).toBe(true);

      // 第 2 次: 未锁 + 计数 1 → allowed
      mockDb.get.mockResolvedValueOnce(null);
      mockDb.get.mockResolvedValueOnce({ cnt: 1 });

      const r2 = await riskControlService.check('user-1', 'payment_failure');
      expect(r2.allowed).toBe(true);

      // 第 3 次: 未锁 + 计数 2 → allowed
      mockDb.get.mockResolvedValueOnce(null);
      mockDb.get.mockResolvedValueOnce({ cnt: 2 });

      const r3 = await riskControlService.check('user-1', 'payment_failure');
      expect(r3.allowed).toBe(true);

      // 第 4 次: 未锁 + 计数 = 3（达到 maxAttempts） → 锁定 + not allowed
      mockDb.get.mockResolvedValueOnce(null);
      mockDb.get.mockResolvedValueOnce({ cnt: 3 });

      const r4 = await riskControlService.check('user-1', 'payment_failure');
      expect(r4.allowed).toBe(false);

      // 第 5 次: 已被锁 → not allowed（不查计数）
      const callsBefore5 = mockDb.get.mock.calls.length;
      mockDb.get.mockResolvedValueOnce({
        blocked_key: 'user-1',
        expires_at: new Date(Date.now() + 1000 * 60 * 30).toISOString(),
      });

      const r5 = await riskControlService.check('user-1', 'payment_failure');
      expect(r5.allowed).toBe(false);
      // 第 5 次 check 期间 get 只被调 1 次（isBlocked，不查计数）
      expect(mockDb.get.mock.calls.length - callsBefore5).toBe(1);
    });

    it('不同 user_id 互不干扰', async () => {
      // user-A 触发锁定
      mockDb.get.mockResolvedValueOnce(null); // A: isBlocked
      mockDb.get.mockResolvedValueOnce({ cnt: 3 }); // A: count
      await riskControlService.check('user-A', 'payment_failure');

      // user-B 不受影响
      mockDb.get.mockResolvedValueOnce(null); // B: isBlocked
      mockDb.get.mockResolvedValueOnce({ cnt: 0 }); // B: count
      const rB = await riskControlService.check('user-B', 'payment_failure');
      expect(rB.allowed).toBe(true);
    });
  });
});