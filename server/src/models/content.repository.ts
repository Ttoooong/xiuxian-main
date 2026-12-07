import db, { TransactionWrapper } from './database';
import { ContentPack } from '../content/types';

/**
 * 内容仓储
 *
 * 内容数据的写入策略：
 *   - 每次启动幂等 upsert-by-id（ON DUPLICATE KEY UPDATE），绕开 seed-once 陷阱
 *   - 删除本组内已废弃的内容行（差集删除）
 *   - 记录内容包版本，内容未变则跳过整个同步
 */

/** 分组 → 表名 + JSON 列 */
const TABLE_SPECS: Record<string, { table: string; jsonCols: string[] }> = {
  sects: { table: 'game_sects', jsonCols: ['skill_ids'] },
  skills: { table: 'game_skills', jsonCols: ['skill_json'] },
  manuals: { table: 'game_manuals', jsonCols: ['skill_ids'] },
  maps: { table: 'game_maps', jsonCols: [] },
  dungeons: { table: 'game_dungeons', jsonCols: ['drop_json', 'first_clear_drop_json', 'monster_json'] },
  chapters: { table: 'game_chapters', jsonCols: [] },
  stories: { table: 'game_stories', jsonCols: ['options_json', 'reward_json'] },
  encounters: { table: 'game_encounters', jsonCols: ['condition_json', 'options_json'] },
};

/** 各分组写入的列（顺序即 INSERT 列顺序） */
const PACK_COLUMNS: Record<string, string[]> = {
  sects: ['id', 'name', 'name_en', 'description', 'type', 'leader', 'location', 'motto', 'skill_ids'],
  skills: [
    'id', 'name', 'name_en', 'description', 'sect_id', 'type', 'effect_type', 'rarity',
    'realm_required', 'max_level', 'level_cost', 'effect_value', 'skill_json', 'school',
  ],
  manuals: ['id', 'name', 'name_en', 'description', 'skill_id', 'skill_ids', 'rarity', 'realm_required', 'price', 'price_currency'],
  maps: ['id', 'name', 'name_en', 'description', 'sort_order', 'realm_required', 'chapter_no'],
  dungeons: [
    'id', 'name', 'name_en', 'description', 'map_id', 'realm_required', 'power_required',
    'daily_limit', 'drop_json', 'first_clear_drop_json', 'monster_json', 'story_id',
  ],
  chapters: ['id', 'name', 'name_en', 'description', 'chapter_no', 'arc', 'realm_required', 'map_id'],
  stories: [
    'id', 'chapter_id', 'chapter_no', 'seq', 'name', 'name_en', 'content', 'scene',
    'options_json', 'is_boss', 'realm_required', 'reward_json',
  ],
  encounters: ['id', 'name', 'name_en', 'description', 'condition_json', 'outcome', 'options_json', 'is_unique'],
};

/** 分组内的内容行 → 数据库行 */
function toRow(group: string, item: any): Record<string, any> {
  switch (group) {
    case 'sects':
      return {
        id: item.id, name: item.name, name_en: item.nameEn ?? null,
        description: item.description, type: item.type, leader: item.leader ?? null,
        location: item.location ?? null, motto: item.motto ?? null,
        skill_ids: JSON.stringify(item.skillIds ?? []),
      };
    case 'skills':
      return {
        id: item.id, name: item.name, name_en: item.nameEn ?? null,
        description: item.description, sect_id: item.sect ?? null,
        type: item.type, effect_type: item.effectType, rarity: item.rarity,
        realm_required: item.realmRequired, max_level: item.maxLevel,
        level_cost: item.levelCost, effect_value: item.effectValue,
        skill_json: JSON.stringify(item), school: item.school ?? null,
      };
    case 'manuals':
      return {
        id: item.id, name: item.name, name_en: item.nameEn ?? null,
        description: item.description, skill_id: item.skillId,
        skill_ids: item.skillIds ? JSON.stringify(item.skillIds) : null,
        rarity: item.rarity, realm_required: item.realmRequired,
        price: item.price, price_currency: item.priceCurrency,
      };
    case 'maps':
      return {
        id: item.id, name: item.name, name_en: item.nameEn ?? null,
        description: item.description, sort_order: item.order,
        realm_required: item.realmRequired, chapter_no: item.chapterNo,
      };
    case 'dungeons':
      return {
        id: item.id, name: item.name, name_en: item.nameEn ?? null,
        description: item.description, map_id: item.mapId,
        realm_required: item.realmRequired, power_required: item.powerRequired,
        daily_limit: item.dailyLimit,
        drop_json: item.drop ? JSON.stringify(item.drop) : null,
        first_clear_drop_json: item.firstClearDrop ? JSON.stringify(item.firstClearDrop) : null,
        monster_json: item.monster ? JSON.stringify(item.monster) : null,
        story_id: item.storyId ?? null,
      };
    case 'chapters':
      return {
        id: item.id, name: item.name, name_en: item.nameEn ?? null,
        description: item.description, chapter_no: item.chapterNo, arc: item.arc,
        realm_required: item.realmRequired, map_id: item.mapId ?? null,
      };
    case 'stories':
      return {
        id: item.id, chapter_id: item.chapterId, chapter_no: item.chapterNo,
        seq: item.seq, name: item.name, name_en: item.nameEn ?? null,
        content: item.content, scene: item.scene ?? null,
        options_json: JSON.stringify(item.options ?? []),
        is_boss: item.isBoss ? 1 : 0, realm_required: item.realmRequired,
        reward_json: item.reward ? JSON.stringify(item.reward) : null,
      };
    case 'encounters':
      return {
        id: item.id, name: item.name, name_en: item.nameEn ?? null,
        description: item.description,
        condition_json: JSON.stringify(item.condition ?? {}),
        outcome: item.outcome ?? null,
        options_json: JSON.stringify(item.options ?? []),
        is_unique: item.isUnique ? 1 : 0,
      };
    default:
      throw new Error(`Unknown content group: ${group}`);
  }
}

/** 单批 upsert 大小（避免 SQL 过长） */
const UPSERT_BATCH = 50;
/** 单批删除的 IN 元素数量 */
const DELETE_BATCH = 200;

export class ContentRepository {
  /**
   * 在事务内同步整个内容包
   */
  async syncPackInTransaction(pack: ContentPack, tx: TransactionWrapper): Promise<void> {
    for (const group of Object.keys(TABLE_SPECS)) {
      const items = (pack as any)[group] ?? [];
      await this.upsertGroup(group, items, tx);
      await this.deleteNotInWithTx(group, items.map((i: any) => i.id), tx);
    }

    // 记录版本
    await tx.run(
      `INSERT INTO content_pack_versions (id, version, description, item_count)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE version = VALUES(version), description = VALUES(description), item_count = VALUES(item_count)`,
      [
        `pack_${pack.meta.version}`,
        pack.meta.version,
        pack.meta.description,
        Object.keys(TABLE_SPECS).reduce((sum, g) => sum + ((pack as any)[g]?.length ?? 0), 0),
      ]
    );
  }

  /** 分批 upsert 一个分组 */
  private async upsertGroup(group: string, items: any[], tx: TransactionWrapper): Promise<void> {
    const spec = TABLE_SPECS[group];
    const columns = PACK_COLUMNS[group];
    if (!spec || !columns) return;

    for (let i = 0; i < items.length; i += UPSERT_BATCH) {
      const chunk = items.slice(i, i + UPSERT_BATCH);
      const values: any[] = [];
      const placeholders = chunk.map((item) => {
        const row = toRow(group, item);
        values.push(...columns.map((c) => row[c]));
        return `(${columns.map(() => '?').join(', ')})`;
      });

      const updateCols = columns
        .filter((c) => c !== 'id')
        .map((c) => `${c} = VALUES(${c})`)
        .join(', ');

      const sql = `INSERT INTO ${spec.table} (${columns.join(', ')}) VALUES ${placeholders.join(', ')}
                  ON DUPLICATE KEY UPDATE ${updateCols}`;
      await tx.run(sql, values);
    }
  }

  /** 删除本组内已不在内容包中的行 */
  private async deleteNotInWithTx(group: string, ids: string[], tx: TransactionWrapper): Promise<void> {
    const spec = TABLE_SPECS[group];
    if (!spec) return;

    if (ids.length === 0) {
      await tx.run(`DELETE FROM ${spec.table}`);
      return;
    }

    for (let i = 0; i < ids.length; i += DELETE_BATCH) {
      const chunk = ids.slice(i, i + DELETE_BATCH);
      const placeholders = chunk.map(() => '?').join(', ');
      await tx.run(
        `DELETE FROM ${spec.table} WHERE id NOT IN (${placeholders})`,
        chunk
      );
    }
  }

  /** 读取当前内容包版本 */
  async getCurrentVersion(): Promise<number | null> {
    const row = (await db.get(
      'SELECT version FROM content_pack_versions ORDER BY version DESC LIMIT 1'
    )) as { version: number } | null;
    return row?.version != null ? Number(row.version) : null;
  }

  /** 读取全部门派 */
  async findAllSects(): Promise<any[]> {
    return (await db.all('SELECT * FROM game_sects ORDER BY id')) as any[];
  }

  /** 读取单个门派 */
  async findSectById(id: string): Promise<any | null> {
    return (await db.get('SELECT * FROM game_sects WHERE id = ?', [id])) as any | null;
  }

  /** 读取全部武学 */
  async findAllSkills(): Promise<any[]> {
    return (await db.all('SELECT * FROM game_skills ORDER BY id')) as any[];
  }

  /** 读取单个武学 */
  async findSkillById(id: string): Promise<any | null> {
    return (await db.get('SELECT * FROM game_skills WHERE id = ?', [id])) as any | null;
  }

  /** 读取全部秘籍 */
  async findAllManuals(): Promise<any[]> {
    return (await db.all('SELECT * FROM game_manuals ORDER BY id')) as any[];
  }

  /** 读取单个秘籍 */
  async findManualById(id: string): Promise<any | null> {
    return (await db.get('SELECT * FROM game_manuals WHERE id = ?', [id])) as any | null;
  }

  /** 读取全部地图 */
  async findAllMaps(): Promise<any[]> {
    return (await db.all('SELECT * FROM game_maps ORDER BY sort_order')) as any[];
  }

  /** 读取全部副本 */
  async findAllDungeons(): Promise<any[]> {
    return (await db.all('SELECT * FROM game_dungeons ORDER BY id')) as any[];
  }

  /** 读取单个副本 */
  async findDungeonById(id: string): Promise<any | null> {
    return (await db.get('SELECT * FROM game_dungeons WHERE id = ?', [id])) as any | null;
  }

  /** 读取全部章节 */
  async findAllChapters(): Promise<any[]> {
    return (await db.all('SELECT * FROM game_chapters ORDER BY chapter_no')) as any[];
  }

  /** 按章读取剧情节点 */
  async findStoriesByChapter(chapterId: string): Promise<any[]> {
    return (await db.all(
      'SELECT * FROM game_stories WHERE chapter_id = ? ORDER BY seq',
      [chapterId]
    )) as any[];
  }

  /** 读取全部剧情节点 */
  async findAllStories(): Promise<any[]> {
    return (await db.all('SELECT * FROM game_stories ORDER BY chapter_no, seq')) as any[];
  }

  /** 读取单个剧情节点 */
  async findStoryById(id: string): Promise<any | null> {
    return (await db.get('SELECT * FROM game_stories WHERE id = ?', [id])) as any | null;
  }

  /** 读取全部奇遇 */
  async findAllEncounters(): Promise<any[]> {
    return (await db.all('SELECT * FROM game_encounters ORDER BY id')) as any[];
  }

  /** 读取单个奇遇 */
  async findEncounterById(id: string): Promise<any | null> {
    return (await db.get('SELECT * FROM game_encounters WHERE id = ?', [id])) as any | null;
  }
}

export const contentRepository = new ContentRepository();
