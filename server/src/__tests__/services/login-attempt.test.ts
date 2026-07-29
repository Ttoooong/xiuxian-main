// 登录失败锁定仓储单元测试（T7a）
// 依赖：setup.ts 已设置 LOGIN_MAX_ATTEMPTS/WINDOW/LOCK 环境变量。

// Mock 数据库（避免依赖真实 MySQL）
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
import { loginAttemptRepository } from '../../models/login-attempt.repository';
import { config } from '../../config';

const mockDb = db as unknown as {
  run: jest.Mock;
  get: jest.Mock;
  all: jest.Mock;
  exec: jest.Mock;
};

const IDENTIFIER = 'test-user-13800138000';

function resetMocks() {
  mockDb.run.mockReset();
  mockDb.get.mockReset();
  mockDb.all.mockReset();
}

describe('loginAttemptRepository（登录失败计数 / 账号锁定）', () => {
  beforeEach(() => {
    resetMocks();
  });

  // ---- 默认配置合理性 ----
  describe('默认配置', () => {
    it('应能从 config 读取锁定参数', () => {
      expect(config.security.lockout.maxAttempts).toBeGreaterThan(0);
      expect(config.security.lockout.windowMinutes).toBeGreaterThan(0);
      expect(config.security.lockout.lockMinutes).toBeGreaterThan(0);
    });
  });

  // ---- getLockStatus ----
  describe('getLockStatus', () => {
    it('无记录时应返回未锁定', async () => {
      mockDb.get.mockResolvedValueOnce(null);
      const status = await loginAttemptRepository.getLockStatus(IDENTIFIER);
      expect(status.locked).toBe(false);
      expect(status.lockedUntil).toBeNull();
      expect(status.remainingSeconds).toBe(0);
    });

    it('记录存在但 locked_until 为 null 时应返回未锁定', async () => {
      mockDb.get.mockResolvedValueOnce({ locked_until: null });
      const status = await loginAttemptRepository.getLockStatus(IDENTIFIER);
      expect(status.locked).toBe(false);
      expect(status.lockedUntil).toBeNull();
    });

    it('locked_until 已过期应返回未锁定', async () => {
      const past = new Date(Date.now() - 60_000).toISOString();
      mockDb.get.mockResolvedValueOnce({ locked_until: past });
      const status = await loginAttemptRepository.getLockStatus(IDENTIFIER);
      expect(status.locked).toBe(false);
    });

    it('locked_until 未到期应返回已锁定 + 剩余秒数', async () => {
      const future = new Date(Date.now() + 5 * 60_000).toISOString(); // 5 分钟后到期
      mockDb.get.mockResolvedValueOnce({ locked_until: future });
      const status = await loginAttemptRepository.getLockStatus(IDENTIFIER);
      expect(status.locked).toBe(true);
      expect(status.lockedUntil).not.toBeNull();
      // 剩余秒数应该在 4 分 30 秒 ~ 5 分之间（向上取整）
      expect(status.remainingSeconds).toBeGreaterThanOrEqual(4 * 60 + 30);
      expect(status.remainingSeconds).toBeLessThanOrEqual(5 * 60);
    });
  });

  // ---- recordFailure ----
  describe('recordFailure', () => {
    it('首次失败应建立计数 1，不触发锁定', async () => {
      mockDb.get.mockResolvedValueOnce(null); // 没有已有记录
      const result = await loginAttemptRepository.recordFailure(IDENTIFIER);

      expect(result.locked).toBe(false);
      expect(result.remainingAttempts).toBe(config.security.lockout.maxAttempts - 1);
      expect(result.remainingSeconds).toBe(0);

      // 应该调用一次 INSERT ... ON DUPLICATE KEY UPDATE
      expect(mockDb.run).toHaveBeenCalledTimes(1);
      const sql = mockDb.run.mock.calls[0][0];
      expect(sql).toMatch(/INSERT INTO login_attempts/);
      expect(sql).toMatch(/ON DUPLICATE KEY UPDATE/);

      // 参数：failed_count = 1, locked_until = null
      const params = mockDb.run.mock.calls[0][1];
      expect(params[0]).toBe(IDENTIFIER);
      expect(params[1]).toBe(1); // failedCount
      expect(params[4]).toBeNull(); // locked_until
    });

    it('窗口内连续失败第 N 次应递增计数，不触发锁定（未达阈值）', async () => {
      const recent = new Date().toISOString();
      mockDb.get.mockResolvedValueOnce({
        identifier: IDENTIFIER,
        failed_count: 2,
        first_failed_at: recent,
        locked_until: null,
      });

      const result = await loginAttemptRepository.recordFailure(IDENTIFIER);
      expect(result.locked).toBe(false);
      expect(result.remainingAttempts).toBe(config.security.lockout.maxAttempts - 3);
      const params = mockDb.run.mock.calls[0][1];
      expect(params[1]).toBe(3); // failedCount 递增到 3
      expect(params[4]).toBeNull();
    });

    it(`连续失败达到 maxAttempts=${config.security.lockout.maxAttempts} 时应触发锁定`, async () => {
      const recent = new Date().toISOString();
      // 当前已有 maxAttempts-1 次失败（差 1 次触发锁定）
      mockDb.get.mockResolvedValueOnce({
        identifier: IDENTIFIER,
        failed_count: config.security.lockout.maxAttempts - 1,
        first_failed_at: recent,
        locked_until: null,
      });

      const result = await loginAttemptRepository.recordFailure(IDENTIFIER);
      expect(result.locked).toBe(true);
      expect(result.remainingAttempts).toBe(0);
      expect(result.remainingSeconds).toBeGreaterThan(0);
      // 锁定时长约等于 config.lockMinutes 分钟
      expect(result.remainingSeconds).toBeLessThanOrEqual(config.security.lockout.lockMinutes * 60);

      const params = mockDb.run.mock.calls[0][1];
      expect(params[1]).toBe(config.security.lockout.maxAttempts);
      expect(params[4]).not.toBeNull(); // locked_until 应被设置
      const lockedUntil = new Date(params[4]);
      const expectedLockMs = config.security.lockout.lockMinutes * 60_000;
      const diffMs = lockedUntil.getTime() - Date.now();
      expect(diffMs).toBeGreaterThan(expectedLockMs - 5_000); // 误差 5s
      expect(diffMs).toBeLessThan(expectedLockMs + 5_000);
    });

    it('窗口已过期应重新开始计数（不累加）', async () => {
      const longAgo = new Date(Date.now() - 2 * config.security.lockout.windowMinutes * 60_000).toISOString();
      mockDb.get.mockResolvedValueOnce({
        identifier: IDENTIFIER,
        failed_count: config.security.lockout.maxAttempts, // 上次已达上限
        first_failed_at: longAgo, // 但已经过了窗口
        locked_until: null,
      });

      const result = await loginAttemptRepository.recordFailure(IDENTIFIER);
      expect(result.locked).toBe(false);
      expect(result.remainingAttempts).toBe(config.security.lockout.maxAttempts - 1);
      const params = mockDb.run.mock.calls[0][1];
      expect(params[1]).toBe(1); // 重置为 1
    });
  });

  // ---- clear ----
  describe('clear（登录成功清零）', () => {
    it('应删除 identifier 对应的记录', async () => {
      mockDb.run.mockResolvedValueOnce({ affectedRows: 1, insertId: 0, changes: 1 });
      await loginAttemptRepository.clear(IDENTIFIER);
      expect(mockDb.run).toHaveBeenCalledTimes(1);
      const sql = mockDb.run.mock.calls[0][0];
      expect(sql).toMatch(/DELETE FROM login_attempts/);
      expect(mockDb.run.mock.calls[0][1]).toEqual([IDENTIFIER]);
    });
  });

  // ---- cleanupExpired ----
  describe('cleanupExpired', () => {
    it('应返回被清理的记录数（affectedRows）', async () => {
      mockDb.run.mockResolvedValueOnce({ affectedRows: 7, insertId: 0, changes: 7 });
      const count = await loginAttemptRepository.cleanupExpired();
      expect(count).toBe(7);

      const sql = mockDb.run.mock.calls[0][0];
      expect(sql).toMatch(/DELETE FROM login_attempts/);
      expect(sql).toMatch(/locked_until IS NULL OR locked_until < \?/);
    });

    it('清理 SQL 应使用 NOW 和窗口起点两个参数', async () => {
      mockDb.run.mockResolvedValueOnce({ affectedRows: 0, insertId: 0, changes: 0 });
      await loginAttemptRepository.cleanupExpired();
      const params = mockDb.run.mock.calls[0][1];
      expect(params).toHaveLength(2);
      expect(params[0]).toBeInstanceOf(Date); // now
      expect(params[1]).toBeInstanceOf(Date); // windowStart
      // windowStart 应早于 now
      expect(params[1].getTime()).toBeLessThanOrEqual(params[0].getTime());
    });
  });

  // ---- 集成场景 ----
  describe('端到端：多次失败后锁定 + clear 后恢复', () => {
    it('第 maxAttempts 次失败后 getLockStatus 应报锁定，clear 后应恢复', async () => {
      // 第 maxAttempts 次失败
      const recent = new Date().toISOString();
      mockDb.get.mockResolvedValueOnce({
        identifier: IDENTIFIER,
        failed_count: config.security.lockout.maxAttempts - 1,
        first_failed_at: recent,
        locked_until: null,
      });
      mockDb.run.mockResolvedValueOnce({ affectedRows: 1, insertId: 0, changes: 1 });

      const failResult = await loginAttemptRepository.recordFailure(IDENTIFIER);
      expect(failResult.locked).toBe(true);

      // 之后 getLockStatus 应该返回锁定
      // 取出 recordFailure 写入的 locked_until
      const lockedUntilParam = mockDb.run.mock.calls[0][1][4];
      mockDb.get.mockResolvedValueOnce({ locked_until: lockedUntilParam });
      const status = await loginAttemptRepository.getLockStatus(IDENTIFIER);
      expect(status.locked).toBe(true);

      // 登录成功调用 clear
      mockDb.run.mockResolvedValueOnce({ affectedRows: 1, insertId: 0, changes: 1 });
      await loginAttemptRepository.clear(IDENTIFIER);

      // clear 后再查 getLockStatus 应返回未锁定（无记录）
      mockDb.get.mockResolvedValueOnce(null);
      const afterClear = await loginAttemptRepository.getLockStatus(IDENTIFIER);
      expect(afterClear.locked).toBe(false);
    });
  });
});