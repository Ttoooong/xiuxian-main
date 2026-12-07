import '../setup';
import { SECT_DEFS } from '../../../content/sects';
import { skillLevelTable } from '../../../content/skills';
import { ALL_SKILL_DEFS } from '../../../content/skills_expansion';
import { ALL_MANUAL_DEFS } from '../../../content/manuals';
import { MAP_DEFS, DUNGEON_DEFS } from '../../../content/maps';
import { CHAPTER_DEFS, STORY_DEFS } from '../../../content/chapters';
import { ENCOUNTER_DEFS } from '../../../content/encounters';

const ID_PATTERN = /^[a-z0-9_-]{1,64}$/;

describe('内容包', () => {
  describe('ID 规范', () => {
    const groups: Array<[string, Array<{ id: string }>]> = [
      ['门派', SECT_DEFS],
      ['武学', ALL_SKILL_DEFS],
      ['秘籍', ALL_MANUAL_DEFS],
      ['地图', MAP_DEFS],
      ['副本', DUNGEON_DEFS],
      ['章节', CHAPTER_DEFS],
      ['剧情节点', STORY_DEFS],
      ['奇遇', ENCOUNTER_DEFS],
    ];

    it.each(groups)('%s 的 ID 都应符合白名单', (_name, items) => {
      const invalid = items.filter((i) => !ID_PATTERN.test(i.id)).map((i) => i.id);
      expect(invalid).toEqual([]);
    });

    it.each(groups)('%s 的 ID 应唯一', (_name, items) => {
      const ids = items.map((i) => i.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  describe('交叉引用', () => {
    it('门派引用的武学都应存在', () => {
      const skillIds = new Set(ALL_SKILL_DEFS.map((s) => s.id));
      const missing = SECT_DEFS.flatMap((sect) =>
        sect.skill_ids.filter((sid) => !skillIds.has(sid)).map((sid) => `${sect.id} -> ${sid}`),
      );
      expect(missing).toEqual([]);
    });

    it('武学归属的门派都应存在', () => {
      const sectIds = new Set(SECT_DEFS.map((s) => s.id));
      const missing = ALL_SKILL_DEFS.filter(
        (s) => s.required_sect && !sectIds.has(s.required_sect),
      ).map((s) => s.id);
      expect(missing).toEqual([]);
    });

    it('秘籍指向的武学都应存在', () => {
      const skillIds = new Set(ALL_SKILL_DEFS.map((s) => s.id));
      const missing = ALL_MANUAL_DEFS.filter((m) => !skillIds.has(m.skill_id)).map((m) => m.id);
      expect(missing).toEqual([]);
    });

    it('副本归属的地图都应存在', () => {
      const mapIds = new Set(MAP_DEFS.map((m) => m.id));
      const missing = DUNGEON_DEFS.filter((d) => !mapIds.has(d.map_id)).map((d) => d.id);
      expect(missing).toEqual([]);
    });

    it('剧情节点归属的章节都应存在', () => {
      const chapterIds = new Set(CHAPTER_DEFS.map((c) => c.id));
      const missing = STORY_DEFS.filter((s) => !chapterIds.has(s.chapter_id)).map((s) => s.id);
      expect(missing).toEqual([]);
    });
  });

  describe('规模', () => {
    it('应满足内容海规模要求', () => {
      expect(SECT_DEFS.length).toBeGreaterThanOrEqual(20);
      expect(ALL_SKILL_DEFS.length).toBeGreaterThanOrEqual(200);
      expect(ALL_MANUAL_DEFS.length).toBeGreaterThanOrEqual(100);
      expect(MAP_DEFS.length).toBeGreaterThanOrEqual(5);
      expect(DUNGEON_DEFS.length).toBeGreaterThanOrEqual(10);
      expect(CHAPTER_DEFS.length).toBe(60);
      expect(STORY_DEFS.length).toBeGreaterThanOrEqual(300);
      expect(ENCOUNTER_DEFS.length).toBeGreaterThanOrEqual(20);
    });

    it('章节序号应从 1 连续到 60', () => {
      const nos = CHAPTER_DEFS.map((c) => c.chapter_no).sort((a, b) => a - b);
      expect(nos).toHaveLength(60);
      for (let i = 0; i < nos.length; i++) {
        expect(nos[i]).toBe(i + 1);
      }
    });
  });

  describe('剧情节点连续性', () => {
    it('每章的节点号应从 1 连续递增', () => {
      const byChapter = new Map<string, number[]>();
      for (const story of STORY_DEFS) {
        const list = byChapter.get(story.chapter_id) ?? [];
        list.push(story.node_no);
        byChapter.set(story.chapter_id, list);
      }
      for (const [chapterId, nodes] of byChapter) {
        const sorted = nodes.sort((a, b) => a - b);
        for (let i = 0; i < sorted.length; i++) {
          expect(sorted[i]).toBe(i + 1);
        }
        expect(sorted.length).toBeGreaterThanOrEqual(5);
      }
    });

    it('每 10 章应有一个 Boss 节点', () => {
      const bossChapters = new Set(
        STORY_DEFS.filter((s) => s.is_boss === 1).map((s) => s.chapter_id),
      );
      expect(bossChapters.size).toBe(6);
    });
  });

  describe('数值合理性', () => {
    it('武学的效果值与升级消耗应为正数', () => {
      for (const skill of ALL_SKILL_DEFS) {
        expect(skill.effect_value).toBeGreaterThan(0);
        expect(skill.level_cost).toBeGreaterThan(0);
        expect(skill.max_level).toBeGreaterThan(0);
      }
    });

    it('副本的奖励与时长应为正数', () => {
      for (const dungeon of DUNGEON_DEFS) {
        expect(dungeon.base_exp_reward).toBeGreaterThan(0);
        expect(dungeon.duration_seconds).toBeGreaterThan(0);
        expect(dungeon.max_daily_runs).toBeGreaterThan(0);
      }
    });

    it('奇遇的触发概率应在 0~1 之间', () => {
      for (const enc of ENCOUNTER_DEFS) {
        const p = enc.condition_json?.probability;
        if (p !== undefined) {
          expect(p).toBeGreaterThanOrEqual(0);
          expect(p).toBeLessThanOrEqual(1);
        }
      }
    });
  });
});

describe('武学等级表', () => {
  it('应按 1.35 次幂成长', () => {
    const table = skillLevelTable(10, 5, 'attack');
    expect(table['1']['attack']).toBeCloseTo(10, 1);
    expect(table['2']['attack']).toBeCloseTo(13.5, 1);
    expect(table['3']['attack']).toBeCloseTo(18.225, 2);
    expect(table['5']['attack']).toBeCloseTo(33.2, 1);
  });

  it('应生成完整等级数', () => {
    const table = skillLevelTable(10, 12, 'defense');
    expect(Object.keys(table)).toHaveLength(12);
    for (let lv = 1; lv <= 12; lv++) {
      expect(table[String(lv)]['defense']).toBeGreaterThan(0);
    }
  });
});
