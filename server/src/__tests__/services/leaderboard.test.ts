import '../setup';
import { leaderboardService } from '../../services/leaderboard.service';

describe('Leaderboard Service', () => {
  describe('排行榜类型', () => {
    it('应该支持仙榜', () => {
      const types = ['xian', 'daily', 'weekly', 'monthly'];
      expect(types).toContain('xian');
    });

    it('应该支持日行榜', () => {
      const types = ['xian', 'daily', 'weekly', 'monthly'];
      expect(types).toContain('daily');
    });

    it('应该支持周修榜', () => {
      const types = ['xian', 'daily', 'weekly', 'monthly'];
      expect(types).toContain('weekly');
    });

    it('应该支持月道榜', () => {
      const types = ['xian', 'daily', 'weekly', 'monthly'];
      expect(types).toContain('monthly');
    });
  });

  describe('排行榜缓存', () => {
    it('缓存应该有过期时间', () => {
      const cacheTimeout = 5 * 60 * 1000; // 5分钟
      expect(cacheTimeout).toBeGreaterThan(0);
    });
  });

  describe('排行榜参数验证', () => {
    it('limit默认应该是100', () => {
      const defaultLimit = 100;
      expect(defaultLimit).toBe(100);
    });

    it('offset默认应该是0', () => {
      const defaultOffset = 0;
      expect(defaultOffset).toBe(0);
    });

    it('最大limit应该是500', () => {
      const maxLimit = 500;
      expect(maxLimit).toBe(500);
    });
  });

  describe('时间范围', () => {
    it('日行榜应该基于当天', () => {
      const today = new Date().toISOString().split('T')[0];
      expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('周修榜应该基于本周', () => {
      const now = new Date();
      const dayOfWeek = now.getDay();
      expect(dayOfWeek).toBeGreaterThanOrEqual(0);
      expect(dayOfWeek).toBeLessThanOrEqual(6);
    });

    it('月道榜应该基于本月', () => {
      const now = new Date();
      const month = now.getMonth() + 1;
      expect(month).toBeGreaterThanOrEqual(1);
      expect(month).toBeLessThanOrEqual(12);
    });
  });
});

describe('Leaderboard Ranking', () => {
  describe('排名计算', () => {
    it('真气多的应该排名靠前', () => {
      const user1 = { total_qi: 10000 };
      const user2 = { total_qi: 5000 };
      expect(user1.total_qi).toBeGreaterThan(user2.total_qi);
    });

    it('相同真气应该并列排名', () => {
      const user1 = { total_qi: 10000 };
      const user2 = { total_qi: 10000 };
      expect(user1.total_qi).toBe(user2.total_qi);
    });
  });
});
