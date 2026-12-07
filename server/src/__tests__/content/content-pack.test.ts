import {
  ALL_SKILL_DEFS,
} from '../../content/skills_expansion';
import { SKILL_DEFS } from '../../content/skills';
import { SECT_DEFS } from '../../content/sects';
import { buildManuals, stableId } from '../../content/manuals';
import { MAP_DEFS, DUNGEON_DEFS, CHAPTER_DEFS } from '../../content/maps';
import { buildStories } from '../../content/chapters';
import { ENCOUNTER_DEFS } from '../../content/encounters';
import { FACTION_EXPANSIONS, expansionIds, WANDERING_SEEDS } from '../../content/skills_expansion';
import { REALM_TIERS } from '../../content/realms';

const SKILLS = ALL_SKILL_DEFS;

describe('武侠内容包', () => {
  describe('门派', () => {
    it('应有 20 个以上门派', () => {
      expect(SECT_DEFS.length).toBeGreaterThanOrEqual(20);
    });

    it('门派 id 应唯一且符合 ID 白名单', () => {
      const ids = SECT_DEFS.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) {
        expect(id).toMatch(/^[a-z0-9_-]{1,64}$/);
      }
    });

    it('每个门派都应有内功传承', () => {
      for (const sect of SECT_DEFS) {
        const hasInternal = sect.skillIds.some(
          (id) => SKILLS.find((s) => s.id === id)?.type === 'internal'
        );
        expect(hasInternal).toBe(true);
      }
    });

    it('门派类型应为合法枚举', () => {
      const types = ['orthodox', 'unorthodox', 'neutral', 'sect', 'royal'];
      for (const sect of SECT_DEFS) {
        expect(types).toContain(sect.type);
      }
    });
  });

  describe('武学', () => {
    it('应有 250 门以上武学', () => {
      expect(SKILLS.length).toBeGreaterThanOrEqual(250);
    });

    it('武学 id 应唯一且符合 ID 白名单', () => {
      const ids = SKILLS.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) {
        expect(id).toMatch(/^[a-z0-9_-]{1,64}$/);
      }
    });

    it('所有武学都应引用存在的门派', () => {
      const sectIds = new Set(SECT_DEFS.map((s) => s.id));
      for (const skill of SKILLS) {
        if (skill.sect) {
          expect(sectIds.has(skill.sect)).toBe(true);
        }
      }
    });

    it('散功不应有门派', () => {
      const wander = SKILLS.filter((s) => s.id.startsWith('skill_wander_'));
      expect(wander.length).toBe(WANDERING_SEEDS.length);
      for (const s of wander) {
        expect(s.sect).toBeUndefined();
      }
    });

    it('境界门槛不应超过 14 阶', () => {
      for (const skill of SKILLS) {
        expect(skill.realmRequired).toBeGreaterThanOrEqual(0);
        expect(skill.realmRequired).toBeLessThanOrEqual(14);
      }
    });

    it('绝学（legend）应有较高的境界门槛', () => {
      const legends = SKILLS.filter((s) => s.rarity === 'legend');
      expect(legends.length).toBeGreaterThan(0);
      for (const s of legends) {
        expect(s.realmRequired).toBeGreaterThanOrEqual(7);
      }
    });

    it('等级表应覆盖 1..maxLevel', () => {
      for (const skill of SKILLS) {
        expect(skill.levels).toBeDefined();
        for (let lv = 1; lv <= skill.maxLevel; lv++) {
          expect(skill.levels![String(lv)]).toBeDefined();
        }
      }
    });

    it('等级表数值应随等级递增', () => {
      for (const skill of SKILLS) {
        for (let lv = 2; lv <= skill.maxLevel; lv++) {
          expect(skill.levels![String(lv)]).toBeGreaterThan(skill.levels![String(lv - 1)]);
        }
      }
    });

    it('不应有武学的境界门槛超出境界体系范围', () => {
      for (const skill of SKILLS) {
        expect(skill.realmRequired).toBeLessThan(REALM_TIERS.length);
      }
    });
  });

  describe('秘籍', () => {
    const manuals = buildManuals(SKILLS);

    it('应为每门武学生成一本秘籍', () => {
      expect(manuals.length).toBe(SKILLS.length + 2);
    });

    it('秘籍 id 应唯一', () => {
      const ids = manuals.map((m) => m.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('秘籍引用的武学都应存在', () => {
      const skillIds = new Set(SKILLS.map((s) => s.id));
      for (const m of manuals) {
        expect(skillIds.has(m.skillId)).toBe(true);
        for (const sid of m.skillIds ?? []) {
          expect(skillIds.has(sid)).toBe(true);
        }
      }
    });

    it('stableId 应确定性生成相同 id', () => {
      expect(stableId('skill_test', 0)).toBe(stableId('skill_test', 0));
      expect(stableId('skill_test', 0)).not.toBe(stableId('skill_test', 1));
    });
  });

  describe('地图与副本', () => {
    it('应有 6 张地图', () => {
      expect(MAP_DEFS).toHaveLength(6);
    });

    it('副本引用的地图都应存在', () => {
      const mapIds = new Set(MAP_DEFS.map((m) => m.id));
      for (const d of DUNGEON_DEFS) {
        expect(mapIds.has(d.mapId)).toBe(true);
      }
    });

    it('每个副本都应有怪物配置（回合制战斗需要）', () => {
      for (const d of DUNGEON_DEFS) {
        expect(d.monster).toBeDefined();
        expect(d.monster!.hp).toBeGreaterThan(0);
        expect(d.monster!.attack).toBeGreaterThan(0);
      }
    });

    it('副本战力门槛应与境界门槛正相关', () => {
      const sorted = [...DUNGEON_DEFS].sort((a, b) => a.realmRequired - b.realmRequired);
      for (let i = 1; i < sorted.length; i++) {
        expect(sorted[i].powerRequired).toBeGreaterThanOrEqual(sorted[i - 1].powerRequired);
      }
    });
  });

  describe('章节与剧情', () => {
    const stories = buildStories();

    it('应有 60 章', () => {
      expect(CHAPTER_DEFS).toHaveLength(60);
    });

    it('章节序号应连续覆盖 1-60', () => {
      const nos = CHAPTER_DEFS.map((c) => c.chapterNo).sort((a, b) => a - b);
      for (let i = 0; i < 60; i++) {
        expect(nos[i]).toBe(i + 1);
      }
    });

    it('每章都应有剧情节点', () => {
      for (const ch of CHAPTER_DEFS) {
        const inChapter = stories.filter((s) => s.chapterId === ch.id);
        expect(inChapter.length).toBeGreaterThanOrEqual(5);
      }
    });

    it('每章都应有 Boss 节点', () => {
      for (const ch of CHAPTER_DEFS) {
        const inChapter = stories.filter((s) => s.chapterId === ch.id);
        expect(inChapter.some((s) => s.isBoss)).toBe(true);
      }
    });

    it('每个节点都应有选项且含隐藏选项', () => {
      for (const s of stories) {
        expect(s.options.length).toBeGreaterThanOrEqual(3);
        expect(s.options.some((o) => o.hidden)).toBe(true);
      }
    });

    it('剧情节点 id 应唯一', () => {
      const ids = stories.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('剧情境界门槛不应超过 14 阶', () => {
      for (const s of stories) {
        expect(s.realmRequired).toBeLessThanOrEqual(14);
      }
    });
  });

  describe('奇遇', () => {
    it('应有 20 个以上奇遇', () => {
      expect(ENCOUNTER_DEFS.length).toBeGreaterThanOrEqual(20);
    });

    it('奇遇 id 应唯一', () => {
      const ids = ENCOUNTER_DEFS.map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('每个奇遇都应有选项且带权重', () => {
      for (const e of ENCOUNTER_DEFS) {
        expect(e.options.length).toBeGreaterThan(0);
        for (const o of e.options) {
          expect(o.weight).toBeGreaterThan(0);
        }
      }
    });

    it('奇遇掉落只应引用既有物品 id', () => {
      const valid = new Set([
        'pill-001', 'pill-002', 'pill-003', 'pill-004', 'pill-005',
        'artifact-001', 'artifact-002', 'artifact-003', 'artifact-004', 'artifact-005', 'artifact-006',
        'herb-001', 'herb-002', 'herb-003', 'herb-004', 'herb-005', 'herb-006', 'herb-007', 'herb-008',
      ]);
      for (const e of ENCOUNTER_DEFS) {
        for (const o of e.options) {
          if (o.reward?.itemId) {
            expect(valid.has(o.reward.itemId)).toBe(true);
          }
        }
      }
    });
  });

  describe('门派扩充包', () => {
    it('24 个门派都应有扩充武学', () => {
      for (const sect of SECT_DEFS) {
        expect(FACTION_EXPANSIONS[sect.id]).toBeDefined();
        expect(FACTION_EXPANSIONS[sect.id].length).toBeGreaterThanOrEqual(7);
      }
    });

    it('扩充武学 id 应与 expansionIds 一致', () => {
      for (const sect of SECT_DEFS) {
        const ids = expansionIds(sect.id);
        const seeds = FACTION_EXPANSIONS[sect.id];
        for (let i = 0; i < seeds.length; i++) {
          const def = SKILLS.find((s) => s.id === ids[i]);
          expect(def).toBeDefined();
          expect(def!.name).toBe(seeds[i].name);
          expect(def!.sect).toBe(sect.id);
        }
      }
    });
  });
});
