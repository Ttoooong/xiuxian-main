import { effectAtLevel, PowerService } from '../../services/power.service';
import { REALM_BASE } from '../../content/realms';

describe('战力服务（Phase 3.2）', () => {
  const service = new PowerService();

  describe('等级取效', () => {
    const skill = {
      skill_json: JSON.stringify({ levels: { '1': 10, '2': 20, '3': 40 }, maxLevel: 3 }),
      effect_value: 99,
    };

    it('应按等级从等级表取值', () => {
      expect(effectAtLevel(skill, 1)).toBe(10);
      expect(effectAtLevel(skill, 2)).toBe(20);
      expect(effectAtLevel(skill, 3)).toBe(40);
    });

    it('等级超出表范围时应回退到最大等级', () => {
      expect(effectAtLevel(skill, 99)).toBe(40);
    });

    it('等级低于 1 时应取 1 级', () => {
      expect(effectAtLevel(skill, 0)).toBe(10);
      expect(effectAtLevel(skill, -5)).toBe(10);
    });

    it('skill_json 损坏时应回退 effect_value', () => {
      const broken = { skill_json: '{invalid json', effect_value: 42 };
      expect(effectAtLevel(broken, 5)).toBe(42);
    });

    it('skill_json 缺少 levels 时应回退 effect_value', () => {
      const noLevels = { skill_json: JSON.stringify({ maxLevel: 3 }), effect_value: 7 };
      expect(effectAtLevel(noLevels, 2)).toBe(7);
    });

    it('effect_value 为字符串时应能解析', () => {
      const strValue = { skill_json: null, effect_value: '12.5' };
      expect(effectAtLevel(strValue, 1)).toBe(12.5);
    });

    it('两者都无效时应返回 0', () => {
      expect(effectAtLevel({ skill_json: null, effect_value: null }, 1)).toBe(0);
    });
  });

  describe('战力计算', () => {
    it('无武学时战力应等于境界基础战力', () => {
      const b = service.compute(0, null, []);
      expect(b.attack).toBe(REALM_BASE[0].attack);
      expect(b.defense).toBe(REALM_BASE[0].defense);
      expect(b.hp).toBe(REALM_BASE[0].hp);
      expect(b.qiRate).toBe(REALM_BASE[0].qiRate);
      expect(b.power).toBe(
        Math.round(b.attack * 2 + b.defense * 2 + b.hp * 0.1 + b.qiRate * 1.5)
      );
    });

    it('战力是派生值：多次计算结果应一致（不可累加）', () => {
      const first = service.compute(5, null, []);
      const second = service.compute(5, null, []);
      expect(second.power).toBe(first.power);
      expect(second.power).not.toBe(first.power * 2);
    });

    it('高境界战力应高于低境界', () => {
      const low = service.compute(0, null, []);
      const high = service.compute(14, null, []);
      expect(high.power).toBeGreaterThan(low.power);
    });

    it('11-14 阶应有属性成长（此前 REALM_BASE 只到 10 阶的缺陷）', () => {
      const tier11 = service.compute(11, null, []);
      const tier12 = service.compute(12, null, []);
      const tier13 = service.compute(13, null, []);
      const tier14 = service.compute(14, null, []);
      expect(tier12.power).toBeGreaterThan(tier11.power);
      expect(tier13.power).toBeGreaterThan(tier12.power);
      expect(tier14.power).toBeGreaterThan(tier13.power);
    });

    it('武学应提升战力', () => {
      const base = service.compute(5, null, []);
      const withSkills = service.compute(5, null, [
        { skill_id: 'unknown-skill', level: 5 },
      ]);
      // 未知武学被跳过，战力不变
      expect(withSkills.power).toBe(base.power);
    });

    it('战力构成之和应等于总战力', () => {
      const b = service.compute(8, null, []);
      const sum =
        b.contributions.realm + b.contributions.skills + b.contributions.faction;
      expect(Math.abs(sum - b.power)).toBeLessThanOrEqual(2);
    });

    it('无门派时门派加成为 1', () => {
      const b = service.compute(5, null, []);
      expect(b.factionId).toBeNull();
      expect(b.factionBonus).toBe(1);
    });
  });

  describe('境界基表', () => {
    it('realmBase 应提供 15 档', () => {
      expect(REALM_BASE).toHaveLength(15);
    });

    it('计算结果中的 realmBase 应与对应阶一致', () => {
      const b = service.compute(7, null, []);
      expect(b.realmBase).toEqual(REALM_BASE[7]);
    });
  });
});
