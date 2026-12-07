/**
 * 内容包生成器
 *
 * 读取 content/*.ts 的内容源，校验交叉引用，输出 content/dist/content-pack.json。
 *
 * 用法：
 *   npm run build:content          # 生成一次
 *   npm run build:content:watch    # 监听内容源变化自动重建
 *
 * 校验失败直接退出非零 —— 内容错误应该在构建期暴露，而不是等到运行时。
 */

import fs from 'fs';
import path from 'path';
import { SECT_DEFS } from '../content/sects';
import { ALL_SKILL_DEFS } from '../content/skills_expansion';
import { MANUAL_DEFS, ALL_MANUAL_DEFS } from '../content/manuals';
import { MAP_DEFS, DUNGEON_DEFS } from '../content/maps';
import { CHAPTER_DEFS, STORY_DEFS, CHAPTER_MANUAL_REWARDS } from '../content/chapters';
import { ENCOUNTER_DEFS } from '../content/encounters';
import { ContentPack } from '../content/types';

const CONTENT_DIR = path.join(__dirname, '..', 'content');
const DIST_DIR = path.join(CONTENT_DIR, 'dist');
const OUT_FILE = path.join(DIST_DIR, 'content-pack.json');

/** 所有内容 ID 必须匹配此白名单 */
const ID_PATTERN = /^[a-z0-9_-]{1,64}$/;

class ValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`内容校验失败（${issues.length} 项）`);
  }
}

/** 收集所有问题，最后统一报告 */
function validate(pack: ContentPack): string[] {
  const issues: string[] = [];
  const skillIds = new Set(pack.skills.map((s) => s.id));
  const sectIds = new Set(pack.sects.map((s) => s.id));
  const manualIds = new Set(pack.manuals.map((m) => m.id));
  const mapIds = new Set(pack.maps.map((m) => m.id));
  const dungeonIds = new Set(pack.dungeons.map((d) => d.id));
  const chapterIds = new Set(pack.chapters.map((c) => c.id));
  const storyIds = new Set(pack.stories.map((s) => s.id));

  // 1. ID 格式
  const groups: Array<[string, Array<{ id: string }>]> = [
    ['sects', pack.sects], ['skills', pack.skills], ['manuals', pack.manuals],
    ['maps', pack.maps], ['dungeons', pack.dungeons], ['chapters', pack.chapters],
    ['stories', pack.stories], ['encounters', pack.encounters],
  ];
  for (const [name, items] of groups) {
    for (const item of items) {
      if (!ID_PATTERN.test(item.id)) {
        issues.push(`${name}: 非法 ID "${item.id}"（只允许 a-z0-9_-，最长 64）`);
      }
    }
  }

  // 2. ID 唯一
  for (const [name, items] of groups) {
    const seen = new Set<string>();
    for (const item of items) {
      if (seen.has(item.id)) issues.push(`${name}: 重复 ID "${item.id}"`);
      seen.add(item.id);
    }
  }

  // 3. 门派 → 武学
  for (const sect of pack.sects) {
    for (const sid of sect.skill_ids) {
      if (!skillIds.has(sid)) {
        issues.push(`门派 "${sect.id}" 引用了不存在的武学 "${sid}"`);
      }
    }
  }

  // 4. 武学 → 门派
  for (const skill of pack.skills) {
    if (skill.required_sect && !sectIds.has(skill.required_sect)) {
      issues.push(`武学 "${skill.id}" 归属了不存在的门派 "${skill.required_sect}"`);
    }
  }

  // 5. 秘籍 → 武学 / 副本
  for (const manual of pack.manuals) {
    if (!skillIds.has(manual.skill_id)) {
      issues.push(`秘籍 "${manual.id}" 指向了不存在的武学 "${manual.skill_id}"`);
    }
    if (manual.drop_from && !dungeonIds.has(manual.drop_from)) {
      issues.push(`秘籍 "${manual.id}" 掉落副本 "${manual.drop_from}" 不存在`);
    }
  }

  // 6. 副本 → 地图；副本 → 掉落物
  // 掉落物可以是秘籍，也可以是既有表（artifacts/pills/herbs）的道具 id
  const EXISTING_ITEM_IDS = new Set([
    'artifact-001', 'artifact-002', 'artifact-003', 'artifact-004', 'artifact-005', 'artifact-006',
    'pill-001', 'pill-002', 'pill-003', 'pill-004', 'pill-005',
    'herb-001', 'herb-002', 'herb-003', 'herb-004', 'herb-005',
    'herb-006', 'herb-007', 'herb-008',
  ]);
  const itemIds = new Set<string>([...manualIds, ...EXISTING_ITEM_IDS]);
  for (const dungeon of pack.dungeons) {
    if (!mapIds.has(dungeon.map_id)) {
      issues.push(`副本 "${dungeon.id}" 归属了不存在的地图 "${dungeon.map_id}"`);
    }
    for (const drop of dungeon.drop_json ?? []) {
      if (!itemIds.has(drop.itemId)) {
        issues.push(`副本 "${dungeon.id}" 掉落物 "${drop.itemId}" 既不是秘籍也不是已知道具`);
      }
    }
  }

  // 7. 剧情 → 章节；节点号连续
  const byChapter = new Map<string, typeof pack.stories>();
  for (const story of pack.stories) {
    if (!chapterIds.has(story.chapter_id)) {
      issues.push(`剧情节点 "${story.id}" 归属了不存在的章节 "${story.chapter_id}"`);
    }
    const list = byChapter.get(story.chapter_id) ?? [];
    list.push(story);
    byChapter.set(story.chapter_id, list);
  }
  for (const [chapterId, list] of byChapter) {
    const nodes = list.map((s) => s.node_no).sort((a, b) => a - b);
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i] !== i + 1) {
        issues.push(`章节 "${chapterId}" 的剧情节点不连续（期望 ${i + 1}，实际 ${nodes[i]}）`);
        break;
      }
    }
  }

  // 8. 章节序号连续
  const chapterNos = pack.chapters.map((c) => c.chapter_no).sort((a, b) => a - b);
  for (let i = 0; i < chapterNos.length; i++) {
    if (chapterNos[i] !== i + 1) {
      issues.push(`章节序号不连续（期望 ${i + 1}，实际 ${chapterNos[i]}）`);
      break;
    }
  }

  // 9. 章节奖励秘籍存在
  for (const [chapterId, skillId] of Object.entries(CHAPTER_MANUAL_REWARDS)) {
    if (!chapterIds.has(chapterId)) {
      issues.push(`章节奖励引用了不存在的章节 "${chapterId}"`);
    }
    if (!skillIds.has(skillId)) {
      issues.push(`章节奖励引用了不存在的武学 "${skillId}"`);
    }
  }

  // 10. 奇遇条件中的地图存在
  for (const enc of pack.encounters) {
    const mapId = enc.condition_json?.mapId;
    if (mapId && !mapIds.has(mapId)) {
      issues.push(`奇遇 "${enc.id}" 指定了不存在的地图 "${mapId}"`);
    }
    if (enc.condition_json?.probability !== undefined) {
      const p = enc.condition_json.probability;
      if (p < 0 || p > 1) {
        issues.push(`奇遇 "${enc.id}" 的触发概率 ${p} 越界（应为 0~1）`);
      }
    }
  }

  return issues;
}

/** 稳定散列：内容未变 → 版本号不变 → 服务端跳过同步 */
function simpleHash(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

function buildPack(): ContentPack {
  return {
    version: '',
    generatedAt: new Date().toISOString(),
    sects: SECT_DEFS,
    skills: ALL_SKILL_DEFS,
    manuals: ALL_MANUAL_DEFS,
    maps: MAP_DEFS,
    dungeons: DUNGEON_DEFS,
    chapters: CHAPTER_DEFS,
    stories: STORY_DEFS,
    encounters: ENCOUNTER_DEFS,
  };
}

function build(): void {
  const pack = buildPack();
  const issues = validate(pack);
  if (issues.length > 0) {
    console.error('内容校验失败：');
    for (const issue of issues) console.error(`  - ${issue}`);
    process.exit(1);
  }

  // 版本号只依赖内容本身，generatedAt 不参与
  const fingerprint = simpleHash(
    JSON.stringify({
      sects: pack.sects, skills: pack.skills, manuals: pack.manuals,
      maps: pack.maps, dungeons: pack.dungeons, chapters: pack.chapters,
      stories: pack.stories, encounters: pack.encounters,
    }),
  );
  pack.version = fingerprint;

  fs.mkdirSync(DIST_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(pack, null, 2), 'utf8');

  const total = pack.sects.length + pack.skills.length + pack.manuals.length
    + pack.maps.length + pack.dungeons.length + pack.chapters.length
    + pack.stories.length + pack.encounters.length;

  console.log(`内容包生成成功 version=${pack.version}`);
  console.log(`  门派 ${pack.sects.length} / 武学 ${pack.skills.length} / 秘籍 ${pack.manuals.length}`);
  console.log(`  地图 ${pack.maps.length} / 副本 ${pack.dungeons.length}`);
  console.log(`  章节 ${pack.chapters.length} / 剧情 ${pack.stories.length} / 奇遇 ${pack.encounters.length}`);
  console.log(`  合计 ${total} 条 → ${OUT_FILE}`);
}

/** 监听内容源变化 */
function watch(): void {
  const SOURCE_FILES = [
    'types.ts', 'sects.ts', 'skills.ts', 'manuals.ts', 'maps.ts', 'chapters.ts', 'encounters.ts',
  ];
  console.log('监听内容源变化中，Ctrl+C 退出…');
  let timer: NodeJS.Timeout | null = null;
  for (const file of SOURCE_FILES) {
    const full = path.join(CONTENT_DIR, file);
    if (!fs.existsSync(full)) continue;
    fs.watch(full, () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        console.log('\n内容源变化，重新生成…');
        try {
          build();
        } catch (err) {
          console.error(`生成失败: ${err instanceof Error ? err.message : String(err)}`);
        }
      }, 150);
    });
  }
  build();
}

if (require.main === module) {
  if (process.argv.includes('--watch')) {
    watch();
  } else {
    build();
  }
}
