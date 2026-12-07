import '../setup';
import { ALL_SKILL_DEFS } from '../../../content/skills_expansion';
import { ALL_MANUAL_DEFS } from '../../../content/manuals';
import { SECT_DEFS } from '../../../content/sects';
import { DUNGEON_DEFS } from '../../../content/maps';

describe('武学内容海', () => {
  describe('规模', () => {
    it('武学总量应达到 200 以上', () => {
      expect(ALL_SKILL_DEFS.length).toBeGreaterThanOrEqual(200);
    });

    it('秘籍总量应达到 200 以上', () => {
      expect(ALL_MANUAL_DEFS.length).toBeGreaterThanOrEqual(200);
    });
  });

  describe('门派传承完整性', () => {
    it('每个门派都应至少有 8 门武学', () => {
      for (const sect of SECT_DEFS) {
        expect(sect.skill_ids.length).toBeGreaterThanOrEqual(8);
      }
    });

    it('门派引用的武学都应存在', () => {
      const ids = new Set(ALL_SKILL_DEFS.map((s) => s.id));
      for (const sect of SECT_DEFS) {
        for (const sid of sect.skill_ids) {
          expect(ids.has(sid)).toBe(true);
        }
      }
    });

    it('每个门派都应覆盖内功与外功两类', () => {
      const byId = new Map(ALL_SKILL_DEFS.map((s) => [s.id, s]));
      for (const sect of SECT_DEFS) {
        const types = new Set(
          sect.skill_ids.map((sid) => byId.get(sid)?.type),
        );
        expect(types.has('internal')).toBe(true);
        expect(types.has('external') || types.has('weapon') || types.has('secret')).toBe(true);
      }
    });

    it('每个门派都应有绝学（legend 稀有度）', () => {
      const byId = new Map(ALL_SKILL_DEFS.map((s) => [s.id, s]));
      for (const sect of SECT_DEFS) {
        const hasLegend = sect.skill_ids.some(
          (sid) => byId.get(sid)?.rarity === 'legend',
        );
        expect(hasLegend).toBe(true);
      }
    });
  });

  describe('江湖散功', () => {
    /** 散功 = 扩充包里 id 以 skill_wander_ 开头的武学 */
    const wanderers = () => ALL_SKILL_DEFS.filter((s) => s.id.startsWith('skill_wander_'));

    it('应有足够数量的江湖散功', () => {
      expect(wanderers().length).toBeGreaterThanOrEqual(20);
    });

    it('散功的境界门槛应较低（人人可学）', () => {
      for (const s of wanderers()) {
        expect(s.required_realm).toBeLessThanOrEqual(5);
      }
    });

    it('散功不应是绝学（留给门派绝学当门槛）', () => {
      for (const s of wanderers()) {
        expect(s.rarity).not.toBe('legend');
      }
    });
  });

  describe('秘籍映射', () => {
    it('每本秘籍都应指向存在的武学', () => {
      const ids = new Set(ALL_SKILL_DEFS.map((s) => s.id));
      for (const m of ALL_MANUAL_DEFS) {
        expect(ids.has(m.skill_id)).toBe(true);
      }
    });

    it('秘籍 id 应唯一', () => {
      const ids = ALL_MANUAL_DEFS.map((m) => m.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('可掉落的秘籍应指向存在的副本', () => {
      const dungeonIds = new Set(DUNGEON_DEFS.map((d) => d.id));
      const droppable = ALL_MANUAL_DEFS.filter((m) => m.drop_from);
      expect(droppable.length).toBeGreaterThanOrEqual(50);
      for (const m of droppable) {
        expect(dungeonIds.has(m.drop_from!)).toBe(true);
      }
    });

    it('秘籍价格应随稀有度递增', () => {
      const common = ALL_MANUAL_DEFS.filter((m) => m.rarity === 'common');
      const legend = ALL_MANUAL_DEFS.filter((m) => m.rarity === 'legend');
      expect(common.length).toBeGreaterThan(0);
      expect(legend.length).toBeGreaterThan(0);
      // legend 用 gold，common 用 copper
      expect(legend.every((m) => m.price_currency === 'gold')).toBe(true);
      expect(common.every((m) => m.price_currency === 'copper')).toBe(true);
    });

    it('秘籍境界门槛应与对应武学一致', () => {
      const byId = new Map(ALL_SKILL_DEFS.map((s) => [s.id, s]));
      // 两本组合秘籍有独立门槛（记载多门功夫），单独排除
      const combos = new Set(['man_wanfa_zongyi', 'man_jiuzhuan_dafa']);
      for (const m of ALL_MANUAL_DEFS) {
        if (combos.has(m.id)) continue;
        const skill = byId.get(m.skill_id)!;
        expect(m.required_realm).toBe(skill.required_realm);
      }
    });
  });

  describe('数值梯度', () => {
    it('效果类型应覆盖全部 8 类', () => {
      const types = new Set(ALL_SKILL_DEFS.map((s) => s.effect_type));
      expect(types).toEqual(
        new Set([
          'attack', 'defense', 'qi_rate', 'crit', 'hp', 'pierce', 'dodge', 'exp_rate',
        ]),
      );
    });

    it('同一效果类型下，绝学应比入门强', () => {
      // 不同效果类型的数值尺度不同（暴击天然低于攻击），
      // 所以只在同一 effect_type 内比较稀有度梯度。
      const effectTypes = new Set(ALL_SKILL_DEFS.map((s) => s.effect_type));
      for (const effect of effectTypes) {
        const commons = ALL_SKILL_DEFS.filter(
          (s) => s.effect_type === effect && s.rarity === 'common',
        );
        const legends = ALL_SKILL_DEFS.filter(
          (s) => s.effect_type === effect && s.rarity === 'legend',
        );
        if (commons.length === 0 || legends.length === 0) continue;
        const commonMax = Math.max(...commons.map((s) => s.effect_value));
        const legendMin = Math.min(...legends.map((s) => s.effect_value));
        expect(legendMin).toBeGreaterThan(commonMax);
      }
    });

    it('绝学的境界门槛应较高', () => {
      const legend = ALL_SKILL_DEFS.filter((s) => s.rarity === 'legend');
      for (const s of legend) {
        expect(s.required_realm).toBeGreaterThanOrEqual(7);
      }
    });
  });
});
