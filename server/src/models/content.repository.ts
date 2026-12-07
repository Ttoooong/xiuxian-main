import db, { withTransaction, TransactionWrapper } from './database';

/**
 * 内容包仓储层
 *
 * 负责把 content/dist/content-pack.json 的内容写入 game_* 表，
 * 以及读取内容供 API 使用。
 *
 * 关键设计：upsert-by-id（用 `col = VALUES(col)`，不是 `id = id`），
 * 保证内容修订能生效；写入与「删除废弃行」在同一个事务里，
 * 避免内容包处于半更新状态。
 */

// ---------- 类型 ----------

export interface GameSect {
  id: string;
  name: string;
  name_en: string | null;
  description: string | null;
  description_en: string | null;
  emblem: string | null;
  faction_type: string;
  base_attack: number;
  base_defense: number;
  base_qi_rate: number;
  recruit_cost: number;
  required_realm: number;
  max_members: number;
  skill_ids: string | null;
  sort_order: number;
}

export interface GameSkill {
  id: string;
  name: string;
  name_en: string | null;
  description: string | null;
  description_en: string | null;
  type: string;
  effect_type: string;
  effect_value: number;
  level_cost: number;
  max_level: number;
  required_realm: number;
  required_sect: string | null;
  rarity: string;
  icon_path: string | null;
  skill_json: string | null;
  is_vip_only: number;
  sort_order: number;
}

export interface GameManual {
  id: string;
  name: string;
  name_en: string | null;
  description: string | null;
  description_en: string | null;
  skill_id: string;
  drop_from: string | null;
  rarity: string;
  price: number;
  price_currency: string;
  required_realm: number;
  icon_path: string | null;
  sort_order: number;
}

export interface GameMap {
  id: string;
  name: string;
  name_en: string | null;
  description: string | null;
  description_en: string | null;
  background: string | null;
  required_realm: number;
  sort_order: number;
}

export interface GameDungeon {
  id: string;
  map_id: string;
  name: string;
  name_en: string | null;
  description: string | null;
  description_en: string | null;
  required_realm: number;
  recommended_power: number;
  base_qi_reward: number;
  base_exp_reward: number;
  base_silver: number;
  duration_seconds: number;
  max_daily_runs: number;
  difficulty: number;
  drop_json: string | null;
  monster_json: string | null;
  sort_order: number;
}

export interface GameChapter {
  id: string;
  chapter_no: number;
  title: string;
  title_en: string | null;
  summary: string | null;
  summary_en: string | null;
  required_realm: number;
  sort_order: number;
}

export interface GameStory {
  id: string;
  chapter_id: string;
  node_no: number;
  title: string | null;
  title_en: string | null;
  content: string;
  content_en: string | null;
  options_json: string | null;
  is_boss: number;
}

export interface GameEncounter {
  id: string;
  name: string;
  name_en: string | null;
  description: string | null;
  description_en: string | null;
  condition_json: string | null;
  weight: number;
  options_json: string | null;
  reward_json: string | null;
  is_unique: number;
  sort_order: number;
}

// ---------- 工具 ----------

/** JSON 字段在入库前统一序列化为字符串 */
export function toJson(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  return JSON.stringify(value);
}

/** MySQL 数值列返回 string，统一转 number */
export function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return typeof value === 'number' ? value : 0;
}

const BATCH_SIZE = 50;

/** 表定义：分组 → 表名 + 需要序列化的 JSON 列 */
const TABLE_SPECS: Record<string, { table: string; jsonCols: string[] }> = {
  sects: { table: 'game_sects', jsonCols: ['skill_ids'] },
  skills: { table: 'game_skills', jsonCols: ['skill_json'] },
  manuals: { table: 'game_manuals', jsonCols: [] },
  maps: { table: 'game_maps', jsonCols: [] },
  dungeons: { table: 'game_dungeons', jsonCols: ['drop_json', 'monster_json'] },
  chapters: { table: 'game_chapters', jsonCols: [] },
  stories: { table: 'game_stories', jsonCols: ['options_json'] },
  encounters: { table: 'game_encounters', jsonCols: ['condition_json', 'options_json', 'reward_json'] },
};

/** 内容包中各分组的列（顺序与 DB 列一致） */
const PACK_COLUMNS: Record<string, string[]> = {
  sects: [
    'id', 'name', 'name_en', 'description', 'description_en', 'emblem', 'faction_type',
    'base_attack', 'base_defense', 'base_qi_rate', 'recruit_cost', 'required_realm',
    'max_members', 'skill_ids', 'sort_order',
  ],
  skills: [
    'id', 'name', 'name_en', 'description', 'description_en', 'type', 'effect_type',
    'effect_value', 'level_cost', 'max_level', 'required_realm', 'required_sect',
    'rarity', 'icon_path', 'skill_json', 'is_vip_only', 'sort_order',
  ],
  manuals: [
    'id', 'name', 'name_en', 'description', 'description_en', 'skill_id', 'drop_from',
    'rarity', 'price', 'price_currency', 'required_realm', 'icon_path', 'sort_order',
  ],
  maps: [
    'id', 'name', 'name_en', 'description', 'description_en', 'background',
    'required_realm', 'sort_order',
  ],
  dungeons: [
    'id', 'map_id', 'name', 'name_en', 'description', 'description_en', 'required_realm',
    'recommended_power', 'base_qi_reward', 'base_exp_reward', 'base_silver',
    'duration_seconds', 'max_daily_runs', 'difficulty', 'drop_json', 'monster_json', 'sort_order',
  ],
  chapters: [
    'id', 'chapter_no', 'title', 'title_en', 'summary', 'summary_en',
    'required_realm', 'sort_order',
  ],
  stories: [
    'id', 'chapter_id', 'node_no', 'title', 'title_en', 'content', 'content_en',
    'options_json', 'is_boss',
  ],
  encounters: [
    'id', 'name', 'name_en', 'description', 'description_en', 'condition_json',
    'weight', 'options_json', 'reward_json', 'is_unique', 'sort_order',
  ],
};

// ---------- 仓储 ----------

export class ContentRepository {
  // ---- 读取 ----

  async findAllSects(): Promise<GameSect[]> {
    return (await db.all('SELECT * FROM game_sects ORDER BY sort_order, id')) as GameSect[];
  }

  async findSectById(id: string): Promise<GameSect | null> {
    return (await db.get('SELECT * FROM game_sects WHERE id = ?', [id])) as GameSect | null;
  }

  async findAllSkills(): Promise<GameSkill[]> {
    return (await db.all('SELECT * FROM game_skills ORDER BY sort_order, id')) as GameSkill[];
  }

  async findSkillsBySect(sectId: string): Promise<GameSkill[]> {
    return (await db.all(
      'SELECT * FROM game_skills WHERE required_sect = ? ORDER BY sort_order, id',
      [sectId],
    )) as GameSkill[];
  }

  async findSkillById(id: string): Promise<GameSkill | null> {
    return (await db.get('SELECT * FROM game_skills WHERE id = ?', [id])) as GameSkill | null;
  }

  async findAllManuals(): Promise<GameManual[]> {
    return (await db.all('SELECT * FROM game_manuals ORDER BY sort_order, id')) as GameManual[];
  }

  async findManualById(id: string): Promise<GameManual | null> {
    return (await db.get('SELECT * FROM game_manuals WHERE id = ?', [id])) as GameManual | null;
  }

  async findAllMaps(): Promise<GameMap[]> {
    return (await db.all('SELECT * FROM game_maps ORDER BY sort_order, id')) as GameMap[];
  }

  async findMapById(id: string): Promise<GameMap | null> {
    return (await db.get('SELECT * FROM game_maps WHERE id = ?', [id])) as GameMap | null;
  }

  async findAllDungeons(): Promise<GameDungeon[]> {
    return (await db.all('SELECT * FROM game_dungeons ORDER BY sort_order, id')) as GameDungeon[];
  }

  async findDungeonsByMap(mapId: string): Promise<GameDungeon[]> {
    return (await db.all(
      'SELECT * FROM game_dungeons WHERE map_id = ? ORDER BY sort_order, id',
      [mapId],
    )) as GameDungeon[];
  }

  async findDungeonById(id: string): Promise<GameDungeon | null> {
    return (await db.get('SELECT * FROM game_dungeons WHERE id = ?', [id])) as GameDungeon | null;
  }

  async findAllChapters(): Promise<GameChapter[]> {
    return (await db.all('SELECT * FROM game_chapters ORDER BY chapter_no')) as GameChapter[];
  }

  async findChapterById(id: string): Promise<GameChapter | null> {
    return (await db.get('SELECT * FROM game_chapters WHERE id = ?', [id])) as GameChapter | null;
  }

  async findStoryNodes(chapterId: string): Promise<GameStory[]> {
    return (await db.all(
      'SELECT * FROM game_stories WHERE chapter_id = ? ORDER BY node_no',
      [chapterId],
    )) as GameStory[];
  }

  async findStoryNodeById(id: string): Promise<GameStory | null> {
    return (await db.get('SELECT * FROM game_stories WHERE id = ?', [id])) as GameStory | null;
  }

  async findAllEncounters(): Promise<GameEncounter[]> {
    return (await db.all('SELECT * FROM game_encounters ORDER BY sort_order, id')) as GameEncounter[];
  }

  async findEncounterById(id: string): Promise<GameEncounter | null> {
    return (await db.get('SELECT * FROM game_encounters WHERE id = ?', [id])) as GameEncounter | null;
  }

  // ---- 内容包版本 ----

  async findPackVersion(pack: string): Promise<{ version: string; item_count: number } | null> {
    const row = await db.get(
      'SELECT version, item_count FROM content_pack_versions WHERE pack = ?',
      [pack],
    );
    if (!row) return null;
    return { version: row.version, item_count: toNumber(row.item_count) };
  }

  /**
   * 在事务中同步整个内容包。
   * 先 upsert 所有分组，再删除各表里「不在新内容包中」的旧行。
   */
  async syncPackInTransaction(
    tx: TransactionWrapper,
    packName: string,
    version: string,
    items: Record<string, any[]>,
  ): Promise<{ total: number; deleted: number }> {
    let total = 0;
    let deleted = 0;

    for (const [group, spec] of Object.entries(TABLE_SPECS)) {
      const rows = items[group] ?? [];
      const columns = PACK_COLUMNS[group];
      total += await this.upsertGroup(tx, spec.table, columns, spec.jsonCols, rows);
      deleted += await this.deleteNotInWithTx(tx, spec.table, rows.map((r) => r.id));
    }

    await tx.run(
      `INSERT INTO content_pack_versions (id, pack, version, item_count, applied_at)
       VALUES (UUID(), ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE version = VALUES(version), item_count = VALUES(item_count), applied_at = NOW()`,
      [packName, version, total],
    );

    return { total, deleted };
  }

  /**
   * 分批 upsert。
   * 用 `col = VALUES(col)` 保证内容修订生效（`id = id` 会让更新永远不生效）。
   */
  private async upsertGroup(
    tx: TransactionWrapper,
    table: string,
    columns: string[],
    jsonCols: string[],
    rows: any[],
  ): Promise<number> {
    if (rows.length === 0) return 0;

    const updateCols = columns.filter((c) => c !== 'id');
    const placeholders = columns.map(() => '?').join(', ');
    const updateClause = updateCols.map((c) => `${c} = VALUES(${c})`).join(', ');
    const sql =
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders}) ` +
      `ON DUPLICATE KEY UPDATE ${updateClause}`;

    let written = 0;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      const params: any[] = [];
      for (const row of batch) {
        for (const col of columns) {
          let value = row[col];
          if (jsonCols.includes(col)) {
            value = toJson(value);
          } else if (value === undefined) {
            value = null;
          }
          params.push(value);
        }
      }
      await tx.run(sql, params);
      written += batch.length;
    }
    return written;
  }

  /** 删除表中不在给定 id 集合内的旧行（内容包删掉的内容要真正消失） */
  private async deleteNotInWithTx(
    tx: TransactionWrapper,
    table: string,
    ids: string[],
  ): Promise<number> {
    if (ids.length === 0) {
      const res = await tx.run(`DELETE FROM ${table}`);
      return res.affectedRows;
    }
    let deleted = 0;
    const step = 200;
    for (let i = 0; i < ids.length; i += step) {
      const chunk = ids.slice(i, i + step);
      const placeholders = chunk.map(() => '?').join(', ');
      const res = await tx.run(
        `DELETE FROM ${table} WHERE id NOT IN (${placeholders})`,
        chunk,
      );
      deleted += res.affectedRows;
    }
    return deleted;
  }
}

export const contentRepository = new ContentRepository();
export { withTransaction };
