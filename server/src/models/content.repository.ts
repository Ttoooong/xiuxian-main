import db, { withTransaction, TransactionWrapper } from './database';

/**
 * 内容包仓储层
 *
 * 负责把 content/dist/content-pack.json 的内容写入 game_* 表，
 * 以及读取内容供 API 使用。
 *
 * 关键设计：upsert-by-id（不是 `id = id`），保证内容修订能生效；
 * 写入与「删除废弃行」在同一个事务里，避免内容包处于半更新状态。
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

/** 表定义：列名 → 是否为 JSON 字段（需要序列化） */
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

/** 内容包中各分组的原始字段（与内容源保持一致） */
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

export class ContentRepository {
  // ---------- 门派 ----------

  async findAllSects(): Promise<GameSect[]> {
    return (await db.all('SELECT * FROM game_sects ORDER BY sort_order, id')) as GameSect[];
  }

  async findSectById(id: string): Promise<GameSect | null> {
    const row = await db.get('SELECT * FROM game_sects WHERE id = ?', [id]);
    return (row as GameSect) || null;
  }

  // ---------- 武学 ----------

  async findAllSkills(): Promise<GameSkill[]> {
    return (await db.all('SELECT * FROM game_skills ORDER BY sort_order, id')) as GameSkill[];
  }

  async findSkillsBySect(sectId: string): Promise<GameSkill[]> {
    return (await db.all(
      'SELECT * FROM game_skills WHERE required_sect = ? ORDER BY sort_order, id', [sectId]
    )) as GameSkill[];
  }

  async findSkillById(id: string): Promise<GameSkill | null> {
    const row = await db.get('SELECT * FROM game_skills WHERE id = ?', [id]);
    return (row as GameSkill) || null;
  }

  // ---------- 秘籍 ----------

  async findAllManuals(): Promise<GameManual[]> {
    return (await db.all('SELECT * FROM game_manuals ORDER BY sort_order, id')) as GameManual[];
  }

  async findManualById(id: string): Promise<GameManual | null> {
    const row = await db.get('SELECT * FROM game_manuals WHERE id = ?', [id]);
    return (row as GameManual) || null;
  }

  // ---------- 地图 / 副本 ----------

  async findAllMaps(): Promise<GameMap[]> {
    return (await db.all('SELECT * FROM game_maps ORDER BY sort_order, id')) as GameMap[];
  }

  async findMapById(id: string): Promise<GameMap | null> {
    const row = await db.get('SELECT * FROM game_maps WHERE id = ?', [id]);
    return (row as GameMap) || null;
  }

  async findAllDungeons(): Promise<GameDungeon[]> {
    return (await db.all('SELECT * FROM game_dungeons ORDER BY sort_order, id')) as GameDungeon[];
  }

  async findDungeonsByMap(mapId: string): Promise<GameDungeon[]> {
    return (await db.all(
      'SELECT * FROM game_dungeons WHERE map_id = ? ORDER BY sort_order, id', [mapId]
    )) as GameDungeon[];
  }

  async findDungeonById(id: string): Promise<GameDungeon | null> {
    const row = await db.get('SELECT * FROM game_dungeons WHERE id = ?', [id]);
    return (row as GameDungeon) || null;
  }

  // ---------- 剧情 ----------

  async findAllChapters(): Promise<GameChapter[]> {
    return (await db.all('SELECT * FROM game_chapters ORDER BY chapter_no')) as GameChapter[];
  }

  async findChapterById(id: string): Promise<GameChapter | null> {
    const row = await db.get('SELECT * FROM game_chapters WHERE id = ?', [id]);
    return (row as GameChapter) || null;
  }

  async findStoryNodes(chapterId: string): Promise<GameStory[]> {
    return (await db.all(
      'SELECT * FROM game_stories WHERE chapter_id = ? ORDER BY node_no', [chapterId]
    )) as GameStory[];
  }

  async findStoryNodeById(id: string): Promise<GameStory | null> {
    const row = await db.get('SELECT * FROM game_stories WHERE id = ?', [id]);
    return (row as GameStory) || null;
  }

  // ---------- 奇遇 ----------

  async findAllEncounters(): Promise<GameEncounter[]> {
    return (await db.all('SELECT * FROM game_encounters ORDER BY sort_order, id')) as GameEncounter[];
  }

  async findEncounterById(id: string): Promise<GameEncounter | null> {
    const row = await db.get('SELECT * FROM game_encounters WHERE id = ?', [id]);
    return (row as GameEncounter) || null;
  }

  // ---------- 内容包版本 ----------

  async findPackVersion(pack: string): Promise<{ version: string; item_count: number } | null> {
    const row = await db.get(
      'SELECT version, item_count FROM content_pack_versions WHERE pack = ? ORDER BY applied_at DESC LIMIT 1',
      [pack]
    );
    if (!row) return null;
    return {
      version: String((row as any).version),
      item_count: toNumber((row as any).item_count),
    };
  }

  /**
   * 在事务内执行内容包同步。
   * 先按稳定 id upsert，再删除不在新版本中的废弃行 —— 两步都在同一事务里，
   * 保证内容包不会处于半更新状态。
   */
  async syncPackInTransaction(
    tx: TransactionWrapper,
    pack: string,
    version: string,
    items: Record<string, any[]>
  ): Promise<{ total: number; deleted: number }> {
    let total = 0;
    let deleted = 0;

    for (const group of Object.keys(PACK_COLUMNS)) {
      const spec = TABLE_SPECS[group];
      const columns = PACK_COLUMNS[group];
      const rows = items[group] ?? [];
      if (rows.length > 0) {
        total += await this.upsertGroup(tx, spec.table, columns, spec.jsonCols, rows);
      }
      deleted += await this.deleteNotInWithTx(tx, spec.table, rows.map((r) => r.id));
    }

    await tx.run(
      `INSERT INTO content_pack_versions (id, pack, version, item_count)
       VALUES (UUID(), ?, ?, ?)
       ON DUPLICATE KEY UPDATE item_count = VALUES(item_count)`,
      [pack, version, total]
    );
    return { total, deleted };
  }

  /** 事务内批量 upsert */
  private async upsertGroup(
    tx: TransactionWrapper,
    table: string,
    columns: string[],
    jsonCols: string[],
    rows: any[]
  ): Promise<number> {
    let count = 0;
    const updateCols = columns.filter((c) => c !== 'id');
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      const values: any[] = [];
      const placeholders = batch.map((row) => {
        for (const col of columns) {
          const raw = row[col];
          if (jsonCols.includes(col)) {
            values.push(toJson(raw));
          } else {
            values.push(raw === undefined ? null : raw);
          }
        }
        return `(${columns.map(() => '?').join(', ')})`;
      });
      const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${placeholders.join(', ')}
        ON DUPLICATE KEY UPDATE ${updateCols.map((c) => `${c} = VALUES(${c})`).join(', ')}`;
      await tx.run(sql, values);
      count += batch.length;
    }
    return count;
  }

  /** 删除不在给定 id 集合中的行，分批构造 IN 子句避免 SQL 过长 */
  private async deleteNotInWithTx(
    tx: TransactionWrapper,
    table: string,
    ids: string[]
  ): Promise<number> {
    if (ids.length === 0) {
      const res = await tx.run(`DELETE FROM ${table}`);
      return res.affectedRows;
    }
    let deleted = 0;
    const CHUNK = 200;
    for (let i = 0; i < ids.length; i += CHUNK) {
      const chunk = ids.slice(i, i + CHUNK);
      const placeholders = chunk.map(() => '?').join(',');
      const res = await tx.run(`DELETE FROM ${table} WHERE id NOT IN (${placeholders})`, chunk);
      deleted += res.affectedRows;
    }
    return deleted;
  }
}

export const contentRepository = new ContentRepository();
export { withTransaction };
