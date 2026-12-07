import {
  REALM_BASE,
  REALM_GROWTH,
  REALM_STAGES,
  REALM_TIERS,
  MAX_REALM_LEVEL,
  breakthroughSuccessRate,
  isMaxRealm,
  nextRealmTier,
  realmBase,
  realmTier,
} from '../../content/realms';

describe('武侠境界体系（Phase 3.1-3.2）', () => {
  describe('境界阶表', () => {
    it('应恰好定义 15 阶（0-14）', () => {
      expect(REALM_TIERS).toHaveLength(15);
      expect(MAX_REALM_LEVEL).toBe(14);
      expect(REALM_TIERS.map((t) => t.level)).toEqual([
        0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
      ]);
    });

    it('应分为 5 大层，每层 3 阶', () => {
      expect(REALM_STAGES).toHaveLength(5);
      for (const stage of REALM_STAGES) {
        const inStage = REALM_TIERS.filter((t) => t.stage === stage.stage);
        expect(inStage).toHaveLength(3);
        expect(inStage.map((t) => t.level)).toEqual([stage.from, stage.from + 1, stage.from + 2]);
      }
    });

    it('境界名称应为「大层名 + 层内小层名」', () => {
      expect(REALM_TIERS[0].name).toBe('丹田境初');
      expect(REALM_TIERS[2].name).toBe('丹田境后');
      expect(REALM_TIERS[3].name).toBe('罡气境初');
      expect(REALM_TIERS[14].name).toBe('天罡境后');
    });

    it('突破修为消耗应逐阶递增', () => {
      for (let i = 1; i < REALM_TIERS.length; i++) {
        expect(REALM_TIERS[i].qiRequired).toBeGreaterThan(REALM_TIERS[i - 1].qiRequired);
      }
    });

    it('第 0 阶不需要突破（凡人）', () => {
      expect(REALM_TIERS[0].qiRequired).toBe(0);
      expect(REALM_TIERS[0].successRate).toBe(1);
    });

    it('成功率应随阶递减但不归零', () => {
      for (let i = 1; i < REALM_TIERS.length; i++) {
        expect(REALM_TIERS[i].successRate).toBeLessThanOrEqual(REALM_TIERS[i - 1].successRate);
        expect(REALM_TIERS[i].successRate).toBeGreaterThan(0);
      }
    });

    it('失败损失比例应在 0-1 之间', () => {
      for (const tier of REALM_TIERS) {
        expect(tier.failureLossRate).toBeGreaterThanOrEqual(0);
        expect(tier.failureLossRate).toBeLessThan(1);
      }
    });

    it('破境心得应能提升成功率（第 1 阶起）', () => {
      for (const tier of REALM_TIERS.slice(1)) {
        expect(tier.insightPerFailure).toBeGreaterThan(0);
        expect(tier.insightRateBonus).toBeGreaterThan(0);
      }
    });
  });

  describe('境界属性基表 REALM_BASE', () => {
    it('应覆盖全部 15 阶（修复此前只到 10 阶的缺陷）', () => {
      expect(REALM_BASE).toHaveLength(15);
      for (let i = 0; i < 15; i++) {
        expect(REALM_BASE[i]).toBeDefined();
        expect(REALM_BASE[i].attack).toBeGreaterThan(0);
        expect(REALM_BASE[i].defense).toBeGreaterThan(0);
        expect(REALM_BASE[i].hp).toBeGreaterThan(0);
        expect(REALM_BASE[i].qiRate).toBeGreaterThan(0);
      }
    });

    it('高阶属性应严格高于低阶（无属性真空）', () => {
      for (let i = 1; i < REALM_BASE.length; i++) {
        expect(REALM_BASE[i].attack).toBeGreaterThan(REALM_BASE[i - 1].attack);
        expect(REALM_BASE[i].defense).toBeGreaterThan(REALM_BASE[i - 1].defense);
        expect(REALM_BASE[i].hp).toBeGreaterThan(REALM_BASE[i - 1].hp);
        expect(REALM_BASE[i].qiRate).toBeGreaterThan(REALM_BASE[i - 1].qiRate);
      }
    });

    it('realmBase 越界应回退到有效档位', () => {
      expect(realmBase(-5)).toEqual(REALM_BASE[0]);
      expect(realmBase(99)).toEqual(REALM_BASE[MAX_REALM_LEVEL]);
      expect(realmBase(3)).toEqual(REALM_BASE[3]);
    });

    it('成长系数应为正', () => {
      expect(REALM_GROWTH.attack).toBeGreaterThan(0);
      expect(REALM_GROWTH.defense).toBeGreaterThan(0);
      expect(REALM_GROWTH.hp).toBeGreaterThan(0);
      expect(REALM_GROWTH.qiRate).toBeGreaterThan(0);
    });

    it('天罡境（12-14 阶）应有可观的属性成长', () => {
      // 高阶增益应显著大于低阶，避免「修炼无用」
      const lowGain = REALM_BASE[1].attack - REALM_BASE[0].attack;
      const highGain = REALM_BASE[14].attack - REALM_BASE[13].attack;
      expect(highGain).toBeGreaterThan(lowGain);
    });
  });

  describe('境界查询', () => {
    it('realmTier 越界应回退', () => {
      expect(realmTier(-1).level).toBe(0);
      expect(realmTier(100).level).toBe(MAX_REALM_LEVEL);
    });

    it('nextRealmTier 在满级时应返回 null', () => {
      expect(nextRealmTier(MAX_REALM_LEVEL)).toBeNull();
      expect(nextRealmTier(0)?.level).toBe(1);
    });

    it('isMaxRealm 应正确判断', () => {
      expect(isMaxRealm(13)).toBe(false);
      expect(isMaxRealm(14)).toBe(true);
      expect(isMaxRealm(99)).toBe(true);
    });
  });

  describe('突破成功率', () => {
    it('基础成功率应等于该阶配置', () => {
      for (const tier of REALM_TIERS) {
        expect(breakthroughSuccessRate(tier.level, 0)).toBeCloseTo(tier.successRate, 5);
      }
    });

    it('破境心得应提升成功率', () => {
      const tier = REALM_TIERS[8];
      const withInsight = breakthroughSuccessRate(8, 10);
      expect(withInsight).toBeGreaterThan(tier.successRate);
    });

    it('成功率应被限制在 0-1 之间', () => {
      expect(breakthroughSuccessRate(0, 0, 5)).toBe(1);
      expect(breakthroughSuccessRate(14, 10000)).toBe(1);
      expect(breakthroughSuccessRate(14, -100)).toBeGreaterThanOrEqual(0);
    });

    it('额外加成应叠加在基础成功率之上', () => {
      const base = breakthroughSuccessRate(5, 0);
      const withBonus = breakthroughSuccessRate(5, 0, 0.1);
      expect(withBonus).toBeCloseTo(base + 0.1, 5);
    });

    it('第 0 阶突破必定成功', () => {
      expect(breakthroughSuccessRate(0, 0)).toBe(1);
    });
  });
});
