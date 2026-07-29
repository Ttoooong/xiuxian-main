import '../setup';
import { qiService } from '../../services/qi.service';
import { vipService } from '../../services/vip.service';
import { HealthData } from '../../models/daily-qi.repository';

// ========================================
// QiService - 真气计算测试
// ========================================

describe('QiService - 真气计算', () => {
  describe('calculateQi (纯函数)', () => {
    it('应该正确计算步数真气', async () => {
      const data: HealthData = { steps: 10000 };
      const result = await qiService.calculateQi(data);

      expect(result.totalQi).toBe(10000);
      expect(result.details.stepsQi).toBe(10000);
    });

    it('应该正确计算跑步真气', async () => {
      const data: HealthData = { running_distance: 5 };
      const result = await qiService.calculateQi(data);

      expect(result.details.runningQi).toBe(5000);
    });

    it('应该正确计算骑行真气', async () => {
      const data: HealthData = { cycling_distance: 10 };
      const result = await qiService.calculateQi(data);

      expect(result.details.cyclingQi).toBe(5000);
    });

    it('应该正确计算运动时长真气', async () => {
      const data: HealthData = { exercise_duration: 30 };
      const result = await qiService.calculateQi(data);

      expect(result.details.exerciseQi).toBe(300);
    });

    it('应该正确计算卡路里真气', async () => {
      const data: HealthData = { calories: 500 };
      const result = await qiService.calculateQi(data);

      expect(result.details.caloriesQi).toBe(2500);
    });

    it('应该给优质睡眠奖励 (7-8小时)', async () => {
      const data: HealthData = { sleep_hours: 7.5 };
      const result = await qiService.calculateQi(data);

      expect(result.details.sleepQi).toBe(500);
    });

    it('不应该给睡眠不足奖励 (<6小时)', async () => {
      const data: HealthData = { sleep_hours: 5 };
      const result = await qiService.calculateQi(data);

      expect(result.details.sleepQi).toBe(0);
    });

    it('不应该给睡眠过多奖励 (>9小时)', async () => {
      const data: HealthData = { sleep_hours: 10 };
      const result = await qiService.calculateQi(data);

      expect(result.details.sleepQi).toBe(0);
    });

    it('应该累加多种来源的真气', async () => {
      const data: HealthData = {
        steps: 5000,
        running_distance: 2,
        calories: 200,
        exercise_duration: 15,
      };
      const result = await qiService.calculateQi(data);

      expect(result.totalQi).toBe(5000 + 2000 + 1000 + 150);
    });

    it('空数据应该返回0', async () => {
      const data: HealthData = {};
      const result = await qiService.calculateQi(data);

      expect(result.totalQi).toBe(0);
    });

    it('应该正确处理大数值', async () => {
      const data: HealthData = { steps: 100000 };
      const result = await qiService.calculateQi(data);

      expect(result.totalQi).toBe(100000);
    });

    it('应该正确处理零值', async () => {
      const data: HealthData = { steps: 0 };
      const result = await qiService.calculateQi(data);

      expect(result.totalQi).toBe(0);
    });
  });
});

// ========================================
// VipService - VIP产品测试
// ========================================

describe('VipService - VIP产品', () => {
  describe('getVipProducts', () => {
    it('应该返回VIP产品列表', () => {
      const products = vipService.getVipProducts();

      expect(products.length).toBeGreaterThan(0);
    });

    it('每个产品应该有必要的字段', () => {
      const products = vipService.getVipProducts();

      for (const product of products) {
        expect(product).toHaveProperty('level');
        expect(product).toHaveProperty('name');
        expect(product).toHaveProperty('price');
        expect(product).toHaveProperty('duration_days');
        expect(product).toHaveProperty('benefits');
      }
    });

    it('产品等级应该是正整数', () => {
      const products = vipService.getVipProducts();

      for (const product of products) {
        expect(product.level).toBeGreaterThan(0);
      }
    });

    it('价格应该是正数', () => {
      const products = vipService.getVipProducts();

      for (const product of products) {
        expect(product.price).toBeGreaterThan(0);
      }
    });

    it('时长应该是正数', () => {
      const products = vipService.getVipProducts();

      for (const product of products) {
        expect(product.duration_days).toBeGreaterThan(0);
      }
    });

    it('benefits 应该是对象', () => {
      const products = vipService.getVipProducts();

      for (const product of products) {
        expect(typeof product.benefits).toBe('object');
      }
    });

    it('不同等级产品应该有不同价格', () => {
      const products = vipService.getVipProducts();
      const prices = products.map(p => p.price);
      const uniquePrices = new Set(prices);

      expect(uniquePrices.size).toBeGreaterThan(1);
    });
  });
});

// ========================================
// RealmService - 境界配置测试
// ========================================

describe('RealmService - 境界配置', () => {
  let realmService: any;

  beforeAll(() => {
    jest.isolateModules(() => {
      realmService = require('../../services/realm.service').realmService;
    });
  });

  describe('getAllRealms', () => {
    it('应该返回境界列表', () => {
      const realms = realmService.getAllRealms();

      expect(realms.length).toBeGreaterThan(0);
    });

    it('境界应该有层级和名称', () => {
      const realms = realmService.getAllRealms();

      for (const realm of realms) {
        expect(realm).toHaveProperty('level');
        expect(realm).toHaveProperty('name');
        expect(realm.level).toBeGreaterThanOrEqual(0);
      }
    });

    it('境界应该有层级排序', () => {
      const realms = realmService.getAllRealms();

      for (let i = 1; i < realms.length; i++) {
        expect(realms[i].level).toBeGreaterThan(realms[i-1].level);
      }
    });

    it('境界应该有足够的数量', () => {
      const realms = realmService.getAllRealms();

      expect(realms.length).toBeGreaterThanOrEqual(10);
    });

    it('每个境界应该有 qiRequired', () => {
      const realms = realmService.getAllRealms();

      for (const realm of realms) {
        expect(realm).toHaveProperty('qiRequired');
        expect(realm.qiRequired).toBeGreaterThanOrEqual(0);
      }
    });

    it('每个境界应该有 task', () => {
      const realms = realmService.getAllRealms();

      for (const realm of realms) {
        expect(realm).toHaveProperty('task');
        expect(realm.task).toHaveProperty('steps');
        expect(realm.task).toHaveProperty('running');
        expect(realm.task).toHaveProperty('cycling');
        expect(realm.task).toHaveProperty('exercise');
      }
    });
  });
});

// ========================================
// 边界情况测试
// ========================================

describe('边界情况测试', () => {
  describe('QiService 边界', () => {
    it('undefined 输入应该安全处理', async () => {
      const data: HealthData = { steps: undefined };
      const result = await qiService.calculateQi(data);

      expect(result.totalQi).toBe(0);
    });

    it('null 输入应该安全处理', async () => {
      const data: HealthData = { steps: null as any };
      const result = await qiService.calculateQi(data);

      expect(result.totalQi).toBe(0);
    });
  });
});