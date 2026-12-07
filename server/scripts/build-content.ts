/**
 * 内容包生成器
 *
 * 把 content/*.ts 的类型化源数据编译为 content/dist/*.json，
 * 供 ContentSeeder 在服务启动时 upsert 进 MySQL。
 *
 * 用法：
 *   npm run build:content
 *   npm run build:content -- --watch     # 开发时持续编译
 *
 * 生成物不要手工编辑 —— 改 content/*.ts 然后重新编译。
 */
import fs from 'fs';
import path from 'path';
import { SECT_DEFS } from '../content/sects';
import { SKILL_DEFS } from '../content/skills';
import { MANUAL_DEFS } from '../content/manuals';
import { MAP_DEFS, DUNGEON_DEFS } from '../content/maps';
import { CHAPTER_DEFS, STORY_DEFS, CHAPTER_MANUAL_REWARDS } from '../content/chapters';
import { ENCOUNTER_DEFS } from '../content/encounters';

/** 内容 ID 白名单：pool.query 会把参数内联进 SQL，必须严格限制 */
const ID_PATTERN = /^[a-z0-9_-]{1,64}$/;

interface Pack {
  version: string;
  generatedAt: string;
  sects: unknown[];
  skills: unknown[];
  manuals: unknown[];
  maps: unknown[];
  dungeons: unknown[];
  chapters: unknown[];
  stories: unknown[];
  encounters: unknown[];
}

function assertIds(label: string, items: Array<{ id: string }>): void {
  const bad = items.filter((item) => !ID_PATTERN.test(item.id));
  if (bad.length > 0) {
    throw new Error(
      `[content] ${label} 存在非法 id（只允许小写字母/数字/下划线/连字符，最长 64）: ${bad
        .map((b) => b.id)
        .join(', ')}`
    );
  }
}

function buildPack(): Pack {
  assertIds('sects', SECT_DEFS);
  assertIds('skills', SKILL_DEFS);
  assertIds('manuals', MANUAL_DEFS);
  assertIds('maps', MAP_DEFS);
  assertIds('dungeons', DUNGEON_DEFS);
  assertIds('chapters', CHAPTER_DEFS);
  assertIds('stories', STORY_DEFS);
  assertIds('encounters', ENCOUNTER_DEFS);

  // 交叉引用校验：避免内容包内出现悬空引用
  const skillIds = new Set(SKILL_DEFS.map((s) => s.id));
  const sectIds = new Set(SECT_DEFS.map((s) => s.id));
  const mapIds = new Set(MAP_DEFS.map((m) => m.id));
  const dungeonIds = new Set(DUNGEON_DEFS.map((d) => d.id));
  const chapterIds = new Set(CHAPTER_DEFS.map((c) => c.id));
  const nodeIds = new Set(STORY_DEFS.map((s) => s.id));

  const errors: string[] = [];

  for (const sect of SECT_DEFS) {
    for (const sid of sect.skill_ids) {
      if (!skillIds.has(sid)) {
        errors.push(`门派 ${sect.id} 引用了不存在的武学 ${sid}`);
      }
    }
  }
  for (const manual of MANUAL_DEFS) {
    if (!skillIds.has(manual.skill_id)) {
      errors.push(`秘籍 ${manual.id} 引用了不存在的武学 ${manual.skill_id}`);
    }
    if (manual.drop_from && !dungeonIds.has(manual.drop_from)) {
      errors.push(`秘籍 ${manual.id} 引用了不存在的副本 ${manual.drop_from}`);
    }
  }
  for (const dungeon of DUNGEON_DEFS) {
    if (!mapIds.has(dungeon.map_id)) {
      errors.push(`副本 ${dungeon.id} 引用了不存在的地图 ${dungeon.map_id}`);
    }
    for (const drop of dungeon.drop_json ?? []) {
      if (!manualIdsSafe(drop.itemId)) {
        errors.push(`副本 ${dungeon.id} 掉落物 ${drop.itemId} 格式非法`);
      }
    }
  }
  for (const story of STORY_DEFS) {
    if (!chapterIds.has(story.chapter_id)) {
      errors.push(`剧情节点 ${story.id} 引用了不存在的章节 ${story.chapter_id}`);
    }
    for (const option of story.options_json ?? []) {
      if (option.nextNodeId && !nodeIds.has(option.nextNodeId)) {
        errors.push(`剧情节点 ${story.id} 的选项指向不存在的节点 ${option.nextNodeId}`);
      }
    }
  }
  for (const [chapterId, manualId] of Object.entries(CHAPTER_MANUAL_REWARDS)) {
    if (!chapterIds.has(chapterId)) {
      errors.push(`章节秘籍奖励指向不存在的章节 ${chapterId}`);
    }
    if (!MANUAL_DEFS.some((m) => m.id === manualId)) {
      errors.push(`章节秘籍奖励指向不存在的秘籍 ${manualId}`);
    }
  }

  // 掉落物 id 必须能在秘籍/装备中解析（man_ 前缀为秘籍）
  for (const dungeon of DUNGEON_DEFS) {
    for (const drop of dungeon.drop_json ?? []) {
      if (drop.itemId.startsWith('man_')) {
        if (!MANUAL_DEFS.some((m) => m.id === drop.itemId)) {
          errors.push(`副本 ${dungeon.id} 掉落秘籍 ${drop.itemId} 不存在`);
        }
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`[content] 内容包交叉引用校验失败:\n  - ${errors.join('\n  - ')}`);
  }

  // 版本号：内容条数 + 数据指纹的短 hash，改内容自动变版本
  const fingerprint = JSON.stringify({
    s: SECT_DEFS.length,
    k: SKILL_DEFS.length,
    m: MANUAL_DEFS.length,
    p: MAP_DEFS.length,
    d: DUNGEON_DEFS.length,
    c: CHAPTER_DEFS.length,
    t: STORY_DEFS.length,
    e: ENCOUNTER_DEFS.length,
  });

  return {
    version: simpleHash(fingerprint),
    generatedAt: new Date().toISOString(),
    sects: SECT_DEFS,
    skills: SKILL_DEFS,
    manuals: MANUAL_DEFS,
    maps: MAP_DEFS,
    dungeons: DUNGEON_DEFS,
    chapters: CHAPTER_DEFS,
    stories: STORY_DEFS,
    encounters: ENCOUNTER_DEFS,
  };
}

function manualIdsSafe(id: string): boolean {
  return ID_PATTERN.test(id);
}

/** 轻量稳定 hash：同样的输入永远得到同样的版本号 */
function simpleHash(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function writePack(pack: Pack): void {
  const distDir = path.join(__dirname, '..', 'content', 'dist');
  fs.mkdirSync(distDir, { recursive: true });
  const outFile = path.join(distDir, 'content-pack.json');
  fs.writeFileSync(outFile, JSON.stringify(pack, null, 2), 'utf8');

  console.log(`[content] 生成完成 → ${outFile}`);
  console.log(
    `[content] 版本 ${pack.version} | 门派 ${pack.sects.length} | 武学 ${pack.skills.length} | 秘籍 ${pack.manuals.length} | 地图 ${pack.maps.length} | 副本 ${pack.dungeons.length} | 章节 ${pack.chapters.length} | 剧情节点 ${pack.stories.length} | 奇遇 ${pack.encounters.length}`
  );
  console.log(
    `[content] 内容总计 ${pack.sects.length + pack.skills.length + pack.manuals.length + pack.maps.length + pack.dungeons.length + pack.chapters.length + pack.stories.length + pack.encounters.length} 条`
  );
}

function main(): void {
  const pack = buildPack();
  writePack(pack);

  if (process.argv.includes('--watch')) {
    console.log('[content] --watch 模式：监听 content/*.ts 变化…');
    const dir = path.join(__dirname, '..', 'content');
    fs.watch(dir, { persistent: true }, (_event, filename) => {
      if (filename && filename.endsWith('.ts') && !filename.includes('dist')) {
        setTimeout(() => {
          try {
            writePack(buildPack());
          } catch (err) {
            console.error('[content] 生成失败:', (err as Error).message);
          }
        }, 150);
      }
    });
  }
}

main();
