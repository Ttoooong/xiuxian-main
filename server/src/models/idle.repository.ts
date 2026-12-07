import db, { withTransaction, TransactionWrapper } from './database';

/**
 * 放置状态仓储
 *
 * 核心表：user_idle_state（每位玩家一行，覆盖式更新）
 *
 * 结算采用 compute-on-read 增量法：
 *   每次玩家上线（或查询状态）时，按 last_settled_at 到当前的时间差补算修为。
 *   不新增 cron，多实例部署天然安全。
 *
 * 并发控制：
 *   事务内用 `UPDATE ... WHERE last_settled_at = ?` 做乐观锁，
 *   影响行数为 0 说明别的实例已经结算过，直接放弃本次写入。
 */

export interface UserIdleState {
  id: string;
  user_id: string;
  cultivation_exp: number;
  power: number;
  attack: number;
  defense: number;
  hp: number;
  qi_rate: number;
  current_map: string | null;
  current_dungeon: string | null;
  idle_started_at: Date | null;
  last_settled_at: Date | null;
  pending_dungeon_ends_at: Date | null;
  offline_hours_capped: number;
}

/** 数值列可能是 string（MySQL DECIMAL/BIGINT） */
function toNum(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return typeof value === 'number' ? value : 0;
}

function toDate(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  const d = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

export class IdleRepository {
  /** 读取玩家放置状态（不存在返回 null） */
  async findByUserId(userId: string): Promise<UserIdleState | null> {
    const row = await db.get('SELECT * FROM user_idle_state WHERE user_id = ?', [userId]);
    if (!row) return null;
    return {
      id: row.id,
      user_id: row.user_id,
      cultivation_exp: toNum(row.cultivation_exp),
      power: toNum(row.power),
      attack: toNum(row.attack),
      defense: toNum(row.defense),
      hp: toNum(row.hp),
      qi_rate: toNum(row.qi_rate),
      current_map: row.current_map,
      current_dungeon: row.current_dungeon,
      idle_started_at: toDate(row.idle_started_at),
      last_settled_at: toDate(row.last_settled_at),
      pending_dungeon_ends_at: toDate(row.pending_dungeon_ends_at),
      offline_hours_capped: toNum(row.offline_hours_capped),
    };
  }

  /**
   * 获取状态，不存在则初始化一行。
   * 用 INSERT IGNORE + 再查，避免并发下重复插入。
   */
  async findOrCreate(userId: string): Promise<UserIdleState> {
    const existing = await this.findByUserId(userId);
    if (existing) return existing;

    await db.run(
      `INSERT IGNORE INTO user_idle_state (id, user_id, cultivation_exp, power, attack, defense, hp, qi_rate,
                                          current_map, idle_started_at, last_settled_at, offline_hours_capped)
       VALUES (UUID(), ?, 0, 0, 0, 0, 0, 0, ?, NOW(), NOW(), 0)`,
      [userId, 'map_zhongyuan'],
    );
    const created = await this.findByUserId(userId);
    if (!created) {
      // 极端情况下 INSERT 被忽略且读不到，直接返回一个内存态默认值
      return {
        id: '', user_id: userId, cultivation_exp: 0, power: 0, attack: 0, defense: 0,
        hp: 0, qi_rate: 0, current_map: 'map_zhongyuan', current_dungeon: null,
        idle_started_at: new Date(), last_settled_at: new Date(),
        pending_dungeon_ends_at: null, offline_hours_capped: 0,
      };
    }
    return created;
  }

  /**
   * 乐观锁结算：只有当 last_settled_at 仍等于入参值时才写入。
   * @returns 是否成功写入（false 表示已被其他实例抢先结算）
   */
  async settleWithLock(
    tx: TransactionWrapper,
    userId: string,
    expectedLastSettledAt: Date | null,
    patch: {
      cultivationExp: number;
      power: number;
      attack: number;
      defense: number;
      hp: number;
      qiRate: number;
      lastSettledAt: Date;
    },
  ): Promise<boolean> {
    const expected = expectedLastSettledAt
      ? expectedLastSettledAt.toISOString().slice(0, 19).replace('T', ' ')
      : null;

    const res = await tx.run(
      `UPDATE user_idle_state
       SET cultivation_exp = ?,
           power = ?,
           attack = ?,
           defense = ?,
           hp = ?,
           qi_rate = ?,
           last_settled_at = ?,
           offline_hours_capped = 0
       WHERE user_id = ? AND (last_settled_at <=> ?)`,
      [
        patch.cultivationExp, patch.power, patch.attack, patch.defense,
        patch.hp, patch.qiRate, patch.lastSettledAt.toISOString().slice(0, 19).replace('T', ' '),
        userId, expected,
      ],
    );
    return res.affectedRows > 0;
  }

  /** 设置当前所在地图 */
  async setCurrentMap(userId: string, mapId: string): Promise<void> {
    await db.run(
      'UPDATE user_idle_state SET current_map = ? WHERE user_id = ?',
      [mapId, userId],
    );
  }

  /**
   * 写入战力派生值。
   * 战力是派生值，必须整体覆盖，不可累加。
   */
  async setPower(
    userId: string,
    breakdown: { power: number; attack: number; defense: number; hp: number; qiRate: number },
  ): Promise<void> {
    await db.run(
      `UPDATE user_idle_state
       SET power = ?, attack = ?, defense = ?, hp = ?, qi_rate = ?
       WHERE user_id = ?`,
      [breakdown.power, breakdown.attack, breakdown.defense, breakdown.hp, breakdown.qiRate, userId],
    );
  }

  /** 设置当前副本与结算截止时间 */
  async setCurrentDungeon(
    userId: string,
    dungeonId: string,
    endsAt: Date | null,
  ): Promise<void> {
    await db.run(
      'UPDATE user_idle_state SET current_dungeon = ?, pending_dungeon_ends_at = ? WHERE user_id = ?',
      [
        dungeonId,
        endsAt ? endsAt.toISOString().slice(0, 19).replace('T', ' ') : null,
        userId,
      ],
    );
  }

  /** 直接设置修为累计值（用于GM/补偿） */
  async setCultivationExp(userId: string, exp: number): Promise<void> {
    await db.run(
      'UPDATE user_idle_state SET cultivation_exp = ? WHERE user_id = ?',
      [exp, userId],
    );
  }

  /** 记录离线时长上限（本次结算实际计入的小时数） */
  async setOfflineHoursCapped(userId: string, hours: number): Promise<void> {
    await db.run(
      'UPDATE user_idle_state SET offline_hours_capped = ? WHERE user_id = ?',
      [hours, userId],
    );
  }

  // ---- 武学（user_martial_skills） ----

  async findMartialSkills(userId: string): Promise<Array<{ skill_id: string; level: number; exp: number }>> {
    const rows = await db.all(
      'SELECT skill_id, level, exp FROM user_martial_skills WHERE user_id = ?',
      [userId],
    );
    return rows.map((r) => ({
      skill_id: r.skill_id,
      level: toNum(r.level),
      exp: toNum(r.exp),
    }));
  }

  /** 授予武学（已存在则忽略） */
  async grantMartialSkill(userId: string, skillId: string): Promise<boolean> {
    const res = await db.run(
      `INSERT IGNORE INTO user_martial_skills (id, user_id, skill_id, level, exp)
       VALUES (UUID(), ?, ?, 1, 0)`,
      [userId, skillId],
    );
    return res.affectedRows > 0;
  }

  /**
   * 提升武学等级。
   * @param maxLevel 上限（来自 game_skills.max_level）
   * @returns 实际提升的级数（0 表示已满级或等级不足）
   */
  async levelUpMartialSkill(
    userId: string,
    skillId: string,
    maxLevel: number,
  ): Promise<number> {
    const current = await db.get(
      'SELECT level FROM user_martial_skills WHERE user_id = ? AND skill_id = ?',
      [userId, skillId],
    );
    if (!current) return 0;
    const level = toNum(current.level);
    if (level >= maxLevel) return 0;
    await db.run(
      'UPDATE user_martial_skills SET level = level + 1 WHERE user_id = ? AND skill_id = ?',
      [userId, skillId],
    );
    return 1;
  }

  // ---- 秘籍（user_manuals） ----

  async hasManual(userId: string, manualId: string): Promise<boolean> {
    const row = await db.get(
      'SELECT id FROM user_manuals WHERE user_id = ? AND manual_id = ?',
      [userId, manualId],
    );
    return !!row;
  }

  async grantManual(userId: string, manualId: string): Promise<boolean> {
    const res = await db.run(
      'INSERT IGNORE INTO user_manuals (id, user_id, manual_id) VALUES (UUID(), ?, ?)',
      [userId, manualId],
    );
    return res.affectedRows > 0;
  }

  async findManuals(userId: string): Promise<string[]> {
    const rows = await db.all(
      'SELECT manual_id FROM user_manuals WHERE user_id = ?',
      [userId],
    );
    return rows.map((r) => r.manual_id);
  }

  // ---- 副本挑战记录（user_dungeon_runs） ----

  async findDungeonRunCount(userId: string, dungeonId: string, runDate: string): Promise<number> {
    const row = await db.get(
      `SELECT run_count FROM user_dungeon_runs
       WHERE user_id = ? AND dungeon_id = ? AND run_date = ?`,
      [userId, dungeonId, runDate],
    );
    return row ? toNum(row.run_count) : 0;
  }

  async incrementDungeonRun(
    userId: string,
    dungeonId: string,
    runDate: string,
    rewardJson: unknown,
  ): Promise<void> {
    await db.run(
      `INSERT INTO user_dungeon_runs (id, user_id, dungeon_id, run_date, run_count, last_reward_json)
       VALUES (UUID(), ?, ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE run_count = run_count + 1, last_reward_json = VALUES(last_reward_json)`,
      [
        userId, dungeonId, runDate,
        rewardJson === undefined || rewardJson === null ? null : JSON.stringify(rewardJson),
      ],
    );
  }

  // ---- 剧情进度（user_story_progress） ----

  async findCompletedStoryIds(userId: string): Promise<string[]> {
    const rows = await db.all(
      'SELECT node_id FROM user_story_progress WHERE user_id = ?',
      [userId],
    );
    return rows.map((r) => r.node_id);
  }

  async completeStoryNode(userId: string, chapterId: string, nodeId: string): Promise<boolean> {
    const res = await db.run(
      `INSERT IGNORE INTO user_story_progress (id, user_id, chapter_id, node_id)
       VALUES (UUID(), ?, ?, ?)`,
      [userId, chapterId, nodeId],
    );
    return res.affectedRows > 0;
  }
}

export const idleRepository = new IdleRepository();
export { withTransaction };
