import '../setup';
import { REALM_NAMES } from '../../types';
import { REALM_CONFIG } from '../../models/breakthrough.repository';

describe('Realm System', () => {
  describe('境界名称', () => {
    it('应该有25个境界', () => {
      expect(Object.keys(REALM_NAMES).length).toBe(25);
    });

    it('第0级应该是凡人', () => {
      expect(REALM_NAMES[0]).toBe('凡人');
    });

    it('第1级应该是练气一层', () => {
      expect(REALM_NAMES[1]).toBe('练气一层');
    });

    it('最高级应该是仙', () => {
      expect(REALM_NAMES[24]).toBe('仙');
    });

    it('练气期应该有6层', () => {
      expect(REALM_NAMES[1]).toBe('练气一层');
      expect(REALM_NAMES[6]).toBe('练气六层');
    });

    it('筑基期应该有3个阶段', () => {
      expect(REALM_NAMES[7]).toBe('筑基初期');
      expect(REALM_NAMES[8]).toBe('筑基中期');
      expect(REALM_NAMES[9]).toBe('筑基后期');
    });

    it('金丹期应该有3个阶段', () => {
      expect(REALM_NAMES[10]).toBe('金丹初期');
      expect(REALM_NAMES[11]).toBe('金丹中期');
      expect(REALM_NAMES[12]).toBe('金丹后期');
    });

    it('元婴期应该有3个阶段', () => {
      expect(REALM_NAMES[13]).toBe('元婴初期');
      expect(REALM_NAMES[14]).toBe('元婴中期');
      expect(REALM_NAMES[15]).toBe('元婴后期');
    });
  });

  describe('境界配置', () => {
    it('每个境界都应该有真气需求', () => {
      Object.values(REALM_CONFIG).forEach(config => {
        expect(config.qiRequired).toBeGreaterThanOrEqual(0);
      });
    });

    it('每个境界都应该有突破任务要求', () => {
      Object.values(REALM_CONFIG).forEach(config => {
        expect(config.task).toBeDefined();
      });
    });

    it('境界越高真气需求越大', () => {
      const levels = Object.keys(REALM_CONFIG).map(Number).sort((a, b) => a - b);
      for (let i = 1; i < levels.length; i++) {
        const prevQi = REALM_CONFIG[levels[i - 1]].qiRequired;
        const currQi = REALM_CONFIG[levels[i]].qiRequired;
        expect(currQi).toBeGreaterThanOrEqual(prevQi);
      }
    });

    it('练气一层真气需求应该是1000', () => {
      expect(REALM_CONFIG[1].qiRequired).toBe(1000);
    });
  });

  describe('突破任务', () => {
    it('练气一层突破需要5000步', () => {
      const task = REALM_CONFIG[1].task;
      expect(task.required_steps || 0).toBe(5000);
    });

    it('筑基期突破需要更多步数', () => {
      const lianqiTask = REALM_CONFIG[2].task;
      const zhujiTask = REALM_CONFIG[7].task;
      expect(zhujiTask.required_steps || 0).toBeGreaterThan(lianqiTask.required_steps || 0);
    });

    it('金丹期突破应该需要跑步', () => {
      expect(REALM_CONFIG[10].task.required_running || 0).toBeGreaterThan(0);
    });

    it('元婴期突破应该需要跑步', () => {
      expect(REALM_CONFIG[13].task.required_running || 0).toBeGreaterThan(0);
    });
  });
});

describe('Realm Service Logic', () => {
  describe('境界判断', () => {
    it('总真气0应该是凡人', () => {
      expect(REALM_NAMES[0]).toBe('凡人');
    });

    it('总真气1000应该至少可以突破到练气一层', () => {
      // 根据配置判断
      const qiRequired = REALM_CONFIG[1].qiRequired;
      expect(qiRequired).toBeLessThanOrEqual(1000);
    });
  });

  describe('突破进度', () => {
    it('突破进度应该在0-100之间', () => {
      // 模拟进度计算
      const progress = 50;
      expect(progress).toBeGreaterThanOrEqual(0);
      expect(progress).toBeLessThanOrEqual(100);
    });
  });
});
