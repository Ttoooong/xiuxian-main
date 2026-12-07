import db, { TransactionWrapper } from './database';
import { v4 as uuidv4 } from 'uuid';

/**
 * 放置状态仓储（Phase 1）
 *
 * 结算采用 compute-on-read 增量法：
 *   不新增 cron，而是在玩家读取状态时按「当前时间 - last_settled_at」计算增量。
 *   用乐观锁（WHERE last_settled_at <=> ?）保证多实例下不会重复结算。
 */

/** 放置状态 */
export interface UserIdleState {
  id: string;
  user_id: string;
  cultivation_exp: number;
  last_settled_at: string;
  offline_hours: number;
  power: number;
  power_json: any;
  created_at: string;
  updated_at: string;
}

/** 玩家已习得的武学 */
export interface UserMartialSkill {
  id: string;
  user_id: string;
  skill_id: string;
  level: number;
  exp_points: number;
  created_at: string;
  updated_at: string;
}

/** 玩家已拥有的秘籍 */
export interface UserManual {
  id: string;
  user_id: string;
  manual_id: string;
  created_at: string;
}

/** 副本通关记录 */
export interface UserDungeonRun {
  id: string;
  user_id: string;
  dungeon_id: string;
  run_date: string;
  cleared: number;
  run_count: number;
  last_reward_json: any;
  last_battle_log: any;
  created_at: string;
  updated_at: string;
}

/** 剧情进度 */
export interface UserStoryProgress {
  id: string;
  user_id: string;
  story_id: string;
  chapter_no: number;
  option_id: string | null;
  completed_at: string;
}

export class IdleRepository {
  /**
   * 查找或创建放置状态
   */
  async findOrCreate(userId: string): Promise<UserIdleState> {
    const existing = await this.findByUser(userId);
    if (existing) return existing;

    const id = uuidv4();
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO user_idle_state
        (id, user_id, cultivation_exp, last_settled_at, offline_hours, power, power_json, created_at, updated_at)
       VALUES (?, ?, 0, ?, 0, 0, NULL, ?, ?)
       ON DUPLICATE KEY UPDATE id = id`,
      [id, userId, now, now, now]
    );
    return (await this.findByUser(userId))!;
  }

  /** 查找放置状态 */
  async findByUser(userId: string, tx?: TransactionWrapper): Promise<UserIdleState | null> {
    const sql = 'SELECT * FROM user_idle_state WHERE user_id = ?';
    if (tx) {
      return (await tx.get(sql, [userId])) as UserIdleState | null;
    }
    return (await db.get(sql, [userId])) as UserIdleState | null;
  }

  /**
   * 乐观锁结算：仅当 last_settled_at 仍等于期望值时才更新
   * @returns 是否成功抢到结算权
   */
  async settleWithLock(
    userId: string,
    expectedLastSettledAt: string,
    patch: { cultivationExp: number; offlineHours: number; lastSettledAt: string }
  ): Promise<boolean> {
    const result = await db.run(
      `UPDATE user_idle_state
       SET cultivation_exp = ?,
           offline_hours = ?,
           last_settled_at = ?
       WHERE user_id = ? AND (last_settled_at <=> ?)`,
      [
        patch.cultivationExp,
        patch.offlineHours,
        patch.lastSettledAt,
        userId,
        expectedLastSettledAt,
      ]
    );
    return result.affectedRows > 0;
  }

  /**
   * 保存战力快照（整体覆盖）
   */
  async setPower(
    userId: string,
    breakdown: { power: number; attack: number; defense: number; hp: number; qiRate: number }
  ): Promise<void> {
    await db.run(
      `UPDATE user_idle_state
       SET power = ?, power_json = ?, updated_at = ?
       WHERE user_id = ?`,
      [
        breakdown.power,
        JSON.stringify(breakdown),
        new Date().toISOString(),
        userId,
      ]
    );
  }

  // ==================== 武学 ====================

  /** 读取玩家已习得的武学 */
  async findMartialSkills(userId: string): Promise<UserMartialSkill[]> {
    return (await db.all(
      'SELECT * FROM user_martial_skills WHERE user_id = ? ORDER BY skill_id',
      [userId]
    )) as UserMartialSkill[];
  }

  /** 是否已习得某门武学 */
  async hasMartialSkill(userId: string, skillId: string): Promise<boolean> {
    const row = await db.get(
      'SELECT id FROM user_martial_skills WHERE user_id = ? AND skill_id = ?',
      [userId, skillId]
    );
    return row != null;
  }

  /** 授予武学（幂等） */
  async grantMartialSkill(userId: string, skillId: string, tx?: TransactionWrapper): Promise<void> {
    const sql = `
      INSERT INTO user_martial_skills (id, user_id, skill_id, level, exp_points, created_at, updated_at)
      VALUES (?, ?, ?, 1, 0, ?, ?)
      ON DUPLICATE KEY UPDATE id = id
    `;
    const now = new Date().toISOString();
    const params = [uuidv4(), userId, skillId, now, now];
    if (tx) {
      await tx.run(sql, params);
    } else {
      await db.run(sql, params);
    }
  }

  /** 提升武学等级（返回新等级；已满级返回原等级） */
  async levelUpMartialSkill(
    userId: string,
    skillId: string,
    maxLevel: number,
    tx?: TransactionWrapper
  ): Promise<number> {
    const sql = `
      UPDATE user_martial_skills
      SET level = LEAST(level + 1, ?), updated_at = ?
      WHERE user_id = ? AND skill_id = ? AND level < ?
    `;
    const now = new Date().toISOString();
    const params = [maxLevel, now, userId, skillId, maxLevel];
    if (tx) {
      await tx.run(sql, params);
    } else {
      await db.run(sql, params);
    }
    const row = await db.get(
      'SELECT level FROM user_martial_skills WHERE user_id = ? AND skill_id = ?',
      [userId, skillId]
    );
    const level = row?.level;
    return typeof level === 'string' ? parseInt(level, 10) : (level ?? 1);
  }

  // ==================== 秘籍 ====================

  /** 是否拥有秘籍 */
  async hasManual(userId: string, manualId: string): Promise<boolean> {
    const row = await db.get(
      'SELECT id FROM user_manuals WHERE user_id = ? AND manual_id = ?',
      [userId, manualId]
    );
    return row != null;
  }

  /** 授予秘籍（幂等） */
  async grantManual(userId: string, manualId: string, tx?: TransactionWrapper): Promise<void> {
    const sql = `
      INSERT INTO user_manuals (id, user_id, manual_id, created_at)
      VALUES (?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE id = id
    `;
    const params = [uuidv4(), userId, manualId, new Date().toISOString()];
    if (tx) {
      await tx.run(sql, params);
    } else {
      await db.run(sql, params);
    }
  }

  /** 读取玩家拥有的秘籍 */
  async findManuals(userId: string): Promise<UserManual[]> {
    return (await db.all(
      'SELECT * FROM user_manuals WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    )) as UserManual[];
  }

  // ==================== 副本 ====================

  /** 读取今日某副本的通关次数 */
  async findDungeonRunCount(userId: string, dungeonId: string): Promise<number> {
    const row = (await db.get(
      `SELECT run_count FROM user_dungeon_runs
       WHERE user_id = ? AND dungeon_id = ? AND run_date = CURDATE()`,
      [userId, dungeonId]
    )) as { run_count: number } | null;
    const n = row?.run_count;
    return typeof n === 'string' ? parseInt(n, 10) : (n ?? 0);
  }

  /** 增加副本通关次数 */
  async incrementDungeonRun(
    userId: string,
    dungeonId: string,
    reward: any,
    battleLog?: any,
    tx?: TransactionWrapper
  ): Promise<void> {
    const sql = `
      INSERT INTO user_dungeon_runs
        (id, user_id, dungeon_id, run_date, cleared, run_count, last_reward_json, last_battle_log, created_at, updated_at)
      VALUES (?, ?, ?, CURDATE(), 1, 1, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        run_count = run_count + 1,
        cleared = 1,
        last_reward_json = VALUES(last_reward_json),
        last_battle_log = VALUES(last_battle_log),
        updated_at = VALUES(updated_at)
    `;
    const now = new Date().toISOString();
    const params = [
      uuidv4(), userId, dungeonId,
      reward ? JSON.stringify(reward) : null,
      battleLog ? JSON.stringify(battleLog) : null,
      now, now,
    ];
    if (tx) {
      await tx.run(sql, params);
    } else {
      await db.run(sql, params);
    }
  }

  // ==================== 剧情 ====================

  /** 读取玩家已完成的剧情节点 id */
  async findCompletedStoryIds(userId: string): Promise<string[]> {
    const rows = (await db.all(
      'SELECT story_id FROM user_story_progress WHERE user_id = ?',
      [userId]
    )) as { story_id: string }[];
    return rows.map((r) => r.story_id);
  }

  /** 标记剧情节点已完成（幂等） */
  async completeStoryNode(
    userId: string,
    storyId: string,
    chapterNo: number,
    optionId: string | null,
    tx?: TransactionWrapper
  ): Promise<void> {
    const sql = `
      INSERT INTO user_story_progress (id, user_id, story_id, chapter_no, option_id, completed_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE id = id
    `;
    const params = [uuidv4(), userId, storyId, chapterNo, optionId, new Date().toISOString()];
    if (tx) {
      await tx.run(sql, params);
    } else {
      await db.run(sql, params);
    }
  }

  /** 读取玩家某章的进度 */
  async findStoryProgressByChapter(userId: string, chapterNo: number): Promise<UserStoryProgress[]> {
    return (await db.all(
      'SELECT * FROM user_story_progress WHERE user_id = ? AND chapter_no = ?',
      [userId, chapterNo]
    )) as UserStoryProgress[];
  }

  // ==================== 奇遇 ====================

  /** 是否已触发过某奇遇 */
  async hasEncounter(userId: string, encounterId: string): Promise<boolean> {
    const row = await db.get(
      'SELECT id FROM user_encounters WHERE user_id = ? AND encounter_id = ?',
      [userId, encounterId]
    );
    return row != null;
  }

  /** 记录奇遇触发（幂等） */
  async recordEncounter(
    userId: string,
    encounterId: string,
    optionId: string | null,
    tx?: TransactionWrapper
  ): Promise<void> {
    const sql = `
      INSERT INTO user_encounters (id, user_id, encounter_id, option_id, triggered_at)
      VALUES (?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE id = id
    `;
    const params = [uuidv4(), userId, encounterId, optionId, new Date().toISOString()];
    if (tx) {
      await tx.run(sql, params);
    } else {
      await db.run(sql, params);
    }
  }

  /** 读取玩家已触发的奇遇 id */
  async findTriggeredEncounterIds(userId: string): Promise<string[]> {
    const rows = (await db.all(
      'SELECT encounter_id FROM user_encounters WHERE user_id = ?',
      [userId]
    )) as { encounter_id: string }[];
    return rows.map((r) => r.encounter_id);
  }

  /** 暴露底层 db（供 service 执行只读查询） */
  getDb(): {
    get(sql: string, params?: any[]): Promise<any>;
    all(sql: string, params?: any[]): Promise<any[]>;
    run(sql: string, params?: any[]): Promise<{ changes: number; affectedRows: number }>;
  } {
    return db;
  }
}

export const idleRepository = new IdleRepository();
