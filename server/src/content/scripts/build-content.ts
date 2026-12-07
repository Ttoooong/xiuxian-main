/**
 * 内容包生成器
 *
 * 用法：
 *   npm run build:content          # 生成 dist/content-pack.json
 *   npm run build:content:watch    # 监听源文件变化自动重建
 *
 * 生成流程：
 *   1. 汇总各内容源（sects / skills / skills_expansion / manuals / maps / chapters / encounters）
 *   2. 交叉引用校验（ID 格式、引用完整性、掉落物品存在性）
 *   3. 输出 dist/content-pack.json（含稳定版本号）
 */
import fs from 'fs';
import path from 'path';
import { SECT_DEFS } from '../sects';
import { SKILL_DEFS } from '../skills';
import { EXPANSION_SKILL_DEFS, expansionIds } from '../skills_expansion';
import { buildManuals } from '../manuals';
import { CHAPTER_DEFS, DUNGEON_DEFS, MAP_DEFS } from '../maps';
import { buildStories } from '../chapters';
import { ENCOUNTER_DEFS } from '../encounters';
import { ContentPack } from '../types';

/** ID 白名单：只允许小写字母、数字、下划线、连字符 */
const ID_PATTERN = /^[a-z0-9_-]{1,64}$/;

/** 既有物品表中的真实 id（副本/奇遇掉落只允许引用这些） */
const EXISTING_ITEM_IDS = new Set([
  // pills
  'pill-001', 'pill-002', 'pill-003', 'pill-004', 'pill-005',
  // artifacts
  'artifact-001', 'artifact-002', 'artifact-003', 'artifact-004', 'artifact-005', 'artifact-006',
  // herbs
  'herb-001', 'herb-002', 'herb-003', 'herb-004', 'herb-005', 'herb-006', 'herb-007', 'herb-008',
]);

/** 校验错误收集器 */
class ValidationErrors {
  private errors: string[] = [];

  add(msg: string): void {
    this.errors.push(msg);
  }

  checkId(id: string, context: string): void {
    if (!ID_PATTERN.test(id)) {
      this.add(`[ID] ${context} 的 id "${id}" 不符合 ${ID_PATTERN}`);
    }
  }

  get list(): string[] {
    return this.errors;
  }

  get count(): number {
    return this.errors.length;
  }
}

/** 稳定哈希：内容变更时生成新版本号，未变更则版本不变 */
function simpleHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 组装门派传承：核心 + 扩充 */
function lineage(sectId: string, core: string[]): string[] {
  return [...core, ...expansionIds(sectId)];
}

function build(): { pack: ContentPack; errors: string[] } {
  const v = new ValidationErrors();

  // ---- 汇总武学 ----
  const allSkills = [...SKILL_DEFS, ...EXPANSION_SKILL_DEFS];

  // ---- 汇总秘籍 ----
  const allManuals = buildManuals(allSkills);

  // ---- 汇总剧情 ----
  const allStories = buildStories();

  // ---- 门派传承 ----
  const allSects = SECT_DEFS.map((s) => ({
    ...s,
    skillIds: lineage(s.id, s.skillIds),
  }));

  // ========== 交叉引用校验 ==========
  const sectIds = new Set(allSects.map((s) => s.id));
  const skillIds = new Set(allSkills.map((s) => s.id));
  const manualIds = new Set(allManuals.map((m) => m.id));
  const mapIds = new Set(MAP_DEFS.map((m) => m.id));
  const chapterIds = new Set(CHAPTER_DEFS.map((c) => c.id));

  // 1. ID 格式
  for (const s of allSects) v.checkId(s.id, `门派 ${s.name}`);
  for (const s of allSkills) v.checkId(s.id, `武学 ${s.name}`);
  for (const m of allManuals) v.checkId(m.id, `秘籍 ${m.name}`);
  for (const m of MAP_DEFS) v.checkId(m.id, `地图 ${m.name}`);
  for (const d of DUNGEON_DEFS) v.checkId(d.id, `副本 ${d.name}`);
  for (const c of CHAPTER_DEFS) v.checkId(c.id, `章节 ${c.name}`);
  for (const s of allStories) v.checkId(s.id, `剧情 ${s.name}`);
  for (const e of ENCOUNTER_DEFS) v.checkId(e.id, `奇遇 ${e.name}`);

  // 2. ID 唯一性
  const dupCheck = (ids: string[], label: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) v.add(`[重复] ${label} id "${id}" 重复`);
      seen.add(id);
    }
  };
  dupCheck(allSects.map((s) => s.id), '门派');
  dupCheck(allSkills.map((s) => s.id), '武学');
  dupCheck(allManuals.map((m) => m.id), '秘籍');
  dupCheck(MAP_DEFS.map((m) => m.id), '地图');
  dupCheck(DUNGEON_DEFS.map((d) => d.id), '副本');
  dupCheck(CHAPTER_DEFS.map((c) => c.id), '章节');
  dupCheck(allStories.map((s) => s.id), '剧情');
  dupCheck(ENCOUNTER_DEFS.map((e) => e.id), '奇遇');

  // 3. 门派传承引用
  for (const sect of allSects) {
    for (const sid of sect.skillIds) {
      if (!skillIds.has(sid)) {
        v.add(`[引用] 门派 ${sect.name} 的传承引用了不存在的武学 "${sid}"`);
      }
    }
  }
  // 4. 武学所属门派存在
  for (const s of allSkills) {
    if (s.sect && !sectIds.has(s.sect)) {
      v.add(`[引用] 武学 ${s.name} 引用了不存在的门派 "${s.sect}"`);
    }
  }
  // 5. 秘籍引用的武学存在
  for (const m of allManuals) {
    if (!skillIds.has(m.skillId)) {
      v.add(`[引用] 秘籍 ${m.name} 引用了不存在的武学 "${m.skillId}"`);
    }
    for (const sid of m.skillIds ?? []) {
      if (!skillIds.has(sid)) {
        v.add(`[引用] 组合秘籍 ${m.name} 引用了不存在的武学 "${sid}"`);
      }
    }
  }
  // 6. 副本引用的地图存在
  for (const d of DUNGEON_DEFS) {
    if (!mapIds.has(d.mapId)) {
      v.add(`[引用] 副本 ${d.name} 引用了不存在的地图 "${d.mapId}"`);
    }
  }
  // 7. 章节引用的地图存在
  for (const c of CHAPTER_DEFS) {
    if (!mapIds.has(c.mapId)) {
      v.add(`[引用] 章节 ${c.name} 引用了不存在的地图 "${c.mapId}"`);
    }
  }
  // 8. 剧情引用的章节存在
  for (const s of allStories) {
    if (!chapterIds.has(s.chapterId)) {
      v.add(`[引用] 剧情 ${s.name} 引用了不存在的章节 "${s.chapterId}"`);
    }
  }
  // 9. 副本/奇遇掉落物品必须是既有物品 id
  const checkReward = (reward: any, where: string) => {
    if (!reward) return;
    if (reward.itemId && !EXISTING_ITEM_IDS.has(reward.itemId)) {
      v.add(`[掉落] ${where} 引用了不存在的物品 "${reward.itemId}"`);
    }
  };
  for (const d of DUNGEON_DEFS) {
    checkReward(d.drop, `副本 ${d.name}`);
    checkReward(d.firstClearDrop, `副本 ${d.name} 首通奖励`);
  }
  for (const e of ENCOUNTER_DEFS) {
    for (const o of e.options) {
      checkReward(o.reward, `奇遇 ${e.name} 选项 ${o.text}`);
    }
  }
  for (const s of allStories) {
    checkReward(s.reward, `剧情 ${s.name}`);
    for (const o of s.options) {
      checkReward(o.reward, `剧情 ${s.name} 选项 ${o.text}`);
    }
  }
  // 10. 副本怪物的武学引用
  for (const d of DUNGEON_DEFS) {
    for (const sid of d.monster?.skillIds ?? []) {
      if (!skillIds.has(sid)) {
        v.add(`[引用] 副本 ${d.name} 的怪物引用了不存在的武学 "${sid}"`);
      }
    }
  }
  // 11. 章节序号连续且覆盖 1-60
  const chapterNos = CHAPTER_DEFS.map((c) => c.chapterNo).sort((a, b) => a - b);
  for (let i = 0; i < 60; i++) {
    if (chapterNos[i] !== i + 1) {
      v.add(`[章节] 章节序号不连续，缺少第 ${i + 1} 章`);
      break;
    }
  }
  // 12. 每个门派至少有一门内功（保证「门派传承完整性」）
  for (const sect of allSects) {
    const hasInternal = sect.skillIds.some((sid) => {
      const sk = allSkills.find((s) => s.id === sid);
      return sk?.type === 'internal';
    });
    if (!hasInternal) {
      v.add(`[传承] 门派 ${sect.name} 没有任何内功武学`);
    }
  }

  const pack: ContentPack = {
    meta: {
      version: 0, // 稍后计算
      generatedAt: new Date().toISOString(),
      description: '这就是江湖 武侠内容包：门派/武学/秘籍/地图/副本/剧情/奇遇',
    },
    sects: allSects,
    skills: allSkills,
    manuals: allManuals,
    maps: MAP_DEFS,
    dungeons: DUNGEON_DEFS,
    chapters: CHAPTER_DEFS,
    stories: allStories,
    encounters: ENCOUNTER_DEFS,
  };

  // 版本号：内容（不含 generatedAt）的稳定哈希
  const fingerprint = JSON.stringify({
    sects: pack.sects,
    skills: pack.skills,
    manuals: pack.manuals,
    maps: pack.maps,
    dungeons: pack.dungeons,
    chapters: pack.chapters,
    stories: pack.stories,
    encounters: pack.encounters,
  });
  pack.meta.version = simpleHash(fingerprint);

  return { pack, errors: v.list };
}

function main(): void {
  const { pack, errors } = build();

  if (errors.length > 0) {
    console.error(`\n❌ 内容包校验失败，共 ${errors.length} 处问题：\n`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  const outDir = path.join(__dirname, '..', '..', '..', 'content', 'dist');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'content-pack.json');
  fs.writeFileSync(outFile, JSON.stringify(pack, null, 2), 'utf8');

  console.log('✅ 内容包生成成功');
  console.log(`   文件：${outFile}`);
  console.log(`   版本：${pack.meta.version}`);
  console.log(`   门派：${pack.sects.length}`);
  console.log(`   武学：${pack.skills.length}`);
  console.log(`   秘籍：${pack.manuals.length}`);
  console.log(`   地图：${pack.maps.length}`);
  console.log(`   副本：${pack.dungeons.length}`);
  console.log(`   章节：${pack.chapters.length}`);
  console.log(`   剧情：${pack.stories.length}`);
  console.log(`   奇遇：${pack.encounters.length}`);
  console.log(`   合计：${pack.sects.length + pack.skills.length + pack.manuals.length + pack.maps.length + pack.dungeons.length + pack.chapters.length + pack.stories.length + pack.encounters.length}`);
}

main();
