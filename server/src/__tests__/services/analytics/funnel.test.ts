// 漏斗分析单元测试（T7.2）
// 覆盖：analytics.service.ts 中的 getFunnelAnalysis() 五步漏斗

jest.mock('../../../models/database', () => {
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

import db from '../../../models/database';
import { analyticsService } from '../../../services/analytics/analytics.service';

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
  mockDb.run.mockResolvedValue({ affectedRows: 1, insertId: 0, changes: 1 });
  mockDb.get.mockResolvedValue(null);
}

describe('analyticsService.getFunnelAnalysis（漏斗分析）', () => {
  beforeEach(() => {
    resetMocks();
  });

  const EXPECTED_STEPS = [
    'user_register',
    'user_login',
    'user_checkin',
    'realm_breakthrough',
    'purchase_vip',
  ];

  it('返回 5 步漏斗结构', async () => {
    const funnel = await analyticsService.getFunnelAnalysis();

    expect(Object.keys(funnel).sort()).toEqual([...EXPECTED_STEPS].sort());
  });

  it('每步调一次 db.get 查询（5 次）', async () => {
    mockDb.get.mockResolvedValue({ cnt: 0 });
    await analyticsService.getFunnelAnalysis();

    expect(mockDb.get).toHaveBeenCalledTimes(5);
  });

  it('SQL 形如 COUNT(DISTINCT user_id) FROM analytics_events WHERE event = ?', async () => {
    mockDb.get.mockResolvedValue({ cnt: 0 });
    await analyticsService.getFunnelAnalysis();

    for (const call of mockDb.get.mock.calls) {
      const sql = call[0] as string;
      expect(sql).toContain('COUNT(DISTINCT user_id)');
      expect(sql).toContain('FROM analytics_events');
      expect(sql).toContain('WHERE event =');
    }
  });

  it('每个步骤传入正确的事件名', async () => {
    mockDb.get.mockResolvedValue({ cnt: 0 });
    await analyticsService.getFunnelAnalysis();

    const queriedEvents = mockDb.get.mock.calls.map(call => call[1][0]);
    expect(queriedEvents).toEqual(EXPECTED_STEPS);
  });

  it('从 db.get 返回的 cnt 中取数', async () => {
    // 每个 step 返回不同计数
    const counts = [100, 80, 60, 30, 10];
    mockDb.get.mockImplementation((() => {
      let i = 0;
      return () => Promise.resolve({ cnt: counts[i++ % counts.length] });
    })() as never);

    const funnel = await analyticsService.getFunnelAnalysis();

    expect(funnel['user_register']).toBe(100);
    expect(funnel['user_login']).toBe(80);
    expect(funnel['user_checkin']).toBe(60);
    expect(funnel['realm_breakthrough']).toBe(30);
    expect(funnel['purchase_vip']).toBe(10);
  });

  it('db.get 返回 null → 0', async () => {
    mockDb.get.mockResolvedValue(null);

    const funnel = await analyticsService.getFunnelAnalysis();

    for (const step of EXPECTED_STEPS) {
      expect(funnel[step]).toBe(0);
    }
  });

  it('db.get 返回 {cnt: undefined} → 0（不应 NaN）', async () => {
    mockDb.get.mockResolvedValue({});

    const funnel = await analyticsService.getFunnelAnalysis();

    for (const step of EXPECTED_STEPS) {
      expect(funnel[step]).toBe(0);
      expect(Number.isNaN(funnel[step] as number)).toBe(false);
    }
  });

  it('返回类型是 Record<string, number>', async () => {
    mockDb.get.mockResolvedValue({ cnt: 5 });

    const funnel = await analyticsService.getFunnelAnalysis();

    for (const step of EXPECTED_STEPS) {
      expect(typeof funnel[step]).toBe('number');
    }
  });

  it('真实场景：注册 1000 → 登录 800 → 签到 500 → 突破 100 → 购买 20', async () => {
    const scenarios = [
      ['user_register', 1000],
      ['user_login', 800],
      ['user_checkin', 500],
      ['realm_breakthrough', 100],
      ['purchase_vip', 20],
    ];

    mockDb.get.mockImplementation(((sqlOrEvent: string, params?: unknown[]) => {
      // params[0] 是 event name
      const event = params?.[0] as string;
      const found = scenarios.find(([e]) => e === event);
      return Promise.resolve({ cnt: found ? found[1] : 0 });
    }) as never);

    const funnel = await analyticsService.getFunnelAnalysis();

    // 验证转化率合理（funnel 单调递减）
    expect(funnel['user_register']).toBe(1000);
    expect(funnel['user_login']).toBeLessThanOrEqual(funnel['user_register'] as number);
    expect(funnel['user_checkin']).toBeLessThanOrEqual(funnel['user_login'] as number);
    expect(funnel['realm_breakthrough']).toBeLessThanOrEqual(funnel['user_checkin'] as number);
    expect(funnel['purchase_vip']).toBeLessThanOrEqual(funnel['realm_breakthrough'] as number);
  });
});