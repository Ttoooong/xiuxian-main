import mysql from 'mysql2/promise';
import { config } from '../config';
import { logger } from '../utils/logger';

/**
 * MySQL 数据库适配层
 *
 * 保持与原 sqlite 兼容层相同的 API 签名，最大程度兼容现有 repository 代码。
 *
 * API:
 *   db.prepare(sql) -> { run(...params), get(...params), all(...params) }
 *   db.run(sql, params?) -> { affectedRows, insertId }
 *   db.get(sql, params?) -> row | null
 *   db.all(sql, params?) -> row[]
 *   db.exec(sql) -> void
 *
 * SQL 占位符使用 ?（mysql2 原生格式）
 *   - INSERT ... ON DUPLICATE KEY UPDATE 代替 ON CONFLICT
 *   - 不再有同步方法（旧 runSync/getSync/allSync 已移除——fire-and-forget 是 bug）
 */

let pool: mysql.Pool;

interface PreparedStatement {
  run(...params: any[]): Promise<{ affectedRows: number; insertId: number }>;
  get(...params: any[]): Promise<any>;
  all(...params: any[]): Promise<any[]>;
}

class MysqlPreparedStatement implements PreparedStatement {
  private sql: string;

  constructor(sql: string) {
    this.sql = sql;
  }

  // 使用 pool.query() 而非 pool.execute()：
  // - pool.execute() 使用真正的 prepared statement，但 MySQL 不支持把 LIMIT/OFFSET 作为参数（报错 ER_WRONG_ARGUMENTS）
  // - pool.query() 把参数内联进 SQL 字符串，避开此限制
  // 性能差异在中小规模项目可忽略；正确性优先
  async run(...params: any[]): Promise<{ affectedRows: number; insertId: number; changes: number }> {
    const [result] = await queryWithTiming<mysql.ResultSetHeader>(this.sql, params);
    return { affectedRows: result.affectedRows, insertId: result.insertId, changes: result.affectedRows };
  }

  async get(...params: any[]): Promise<any> {
    const [rows] = await queryWithTiming<any[]>(this.sql, params);
    const row = Array.isArray(rows) ? rows[0] : (rows as any)[0];
    return row ?? null;
  }

  async all(...params: any[]): Promise<any[]> {
    const [rows] = await queryWithTiming<any[]>(this.sql, params);
    return Array.isArray(rows) ? rows : [rows as any];
  }
}

function normalizeParams(params: any[] = []): any[] {
  return params.map((p) => {
    if (p === undefined) return null;
    if (p instanceof Date) {
      return p.toISOString().slice(0, 19).replace('T', ' ');
    }
    // ISO 8601 字符串（new Date().toISOString() 形式）→ MySQL DATETIME
    if (typeof p === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(p)) {
      return p.slice(0, 19).replace('T', ' ');
    }
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p;
  });
}

const SLOW_SQL_MS = 500;

async function queryWithTiming<T>(sql: string, params: unknown[]): Promise<[T, any]> {
  const start = Date.now();
  try {
    const result = await pool.query(sql, normalizeParams(params)) as [T, any];
    const elapsed = Date.now() - start;
    if (elapsed > SLOW_SQL_MS) {
      logger.warn(`[Slow SQL] ${elapsed}ms ${sql.slice(0, 120)}`);
    }
    return result;
  } catch (err) {
    const elapsed = Date.now() - start;
    logger.error(`[SQL Error] ${elapsed}ms ${sql.slice(0, 120)}`);
    throw err;
  }
}

async function runAsync(sql: string, params: any[] = []): Promise<{ affectedRows: number; insertId: number; changes: number }> {
  const [result] = await queryWithTiming<mysql.ResultSetHeader>(sql, params);
  return { affectedRows: result.affectedRows, insertId: result.insertId, changes: result.affectedRows };
}

async function getAsync(sql: string, params: any[] = []): Promise<any> {
  const [rows] = await queryWithTiming<any[]>(sql, params);
  const arr = Array.isArray(rows) ? rows : [rows as any];
  return arr[0] ?? null;
}

async function allAsync(sql: string, params: any[] = []): Promise<any[]> {
  const [rows] = await queryWithTiming<any[]>(sql, params);
  return Array.isArray(rows) ? rows : [rows as any];
}

async function execAsync(sql: string): Promise<void> {
  const start = Date.now();
  try {
    await pool.query(sql);
    const elapsed = Date.now() - start;
    if (elapsed > SLOW_SQL_MS) {
      logger.warn(`[Slow SQL] ${elapsed}ms ${sql.slice(0, 120)}`);
    }
  } catch (err) {
    const elapsed = Date.now() - start;
    logger.error(`[SQL Error] ${elapsed}ms ${sql.slice(0, 120)}`);
    throw err;
  }
}

/**
 * 事务支持
 */
export interface TransactionWrapper {
  run(sql: string, params?: any[]): Promise<{ affectedRows: number; insertId: number; changes: number }>;
  get(sql: string, params?: any[]): Promise<any>;
  all(sql: string, params?: any[]): Promise<any[]>;
}

export async function withTransaction<T>(callback: (tx: TransactionWrapper) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.query('BEGIN');
    const tx: TransactionWrapper = {
      run: async (sql, params = []) => {
        const start = Date.now();
        const [result] = await conn.query<mysql.ResultSetHeader>(sql, normalizeParams(params));
        const elapsed = Date.now() - start;
        if (elapsed > SLOW_SQL_MS) logger.warn(`[Slow SQL Tx] ${elapsed}ms ${sql.slice(0, 120)}`);
        return { affectedRows: result.affectedRows, insertId: result.insertId, changes: result.affectedRows };
      },
      get: async (sql, params = []) => {
        const start = Date.now();
        const [rows] = await conn.query<any[]>(sql, normalizeParams(params));
        const elapsed = Date.now() - start;
        if (elapsed > SLOW_SQL_MS) logger.warn(`[Slow SQL Tx] ${elapsed}ms ${sql.slice(0, 120)}`);
        const arr = Array.isArray(rows) ? rows : [rows as any];
        return arr[0] ?? null;
      },
      all: async (sql, params = []) => {
        const start = Date.now();
        const [rows] = await conn.query<any[]>(sql, normalizeParams(params));
        const elapsed = Date.now() - start;
        if (elapsed > SLOW_SQL_MS) logger.warn(`[Slow SQL Tx] ${elapsed}ms ${sql.slice(0, 120)}`);
        return Array.isArray(rows) ? rows : [rows as any];
      },
    };
    const result = await callback(tx);
    await conn.query('COMMIT');
    return result;
  } catch (err) {
    await conn.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * 初始化数据库连接池
 */
export async function initDatabaseAsync(): Promise<void> {
  pool = mysql.createPool({
    host: config.database.host,
    port: config.database.port,
    user: config.database.user,
    password: config.database.password,
    database: config.database.database,
    waitForConnections: true,
    connectionLimit: 20,
    queueLimit: 0,
    charset: 'utf8mb4',
    timezone: '+00:00',
  });

  // 测试连接
  const conn = await pool.getConnection();
  try {
    await conn.query('SELECT 1');
    console.log(`✅ MySQL connected: ${config.database.host}:${config.database.port}/${config.database.database}`);
  } finally {
    conn.release();
  }
}

/**
 * 兼容旧 API 的数据库对象
 */
const db = {
  prepare(sql: string): PreparedStatement {
    return new MysqlPreparedStatement(sql);
  },

  run(sql: string, params: any[] = []): Promise<{ affectedRows: number; insertId: number; changes: number }> {
    return runAsync(sql, params);
  },

  get(sql: string, params: any[] = []): Promise<any> {
    return getAsync(sql, params);
  },

  all(sql: string, params: any[] = []): Promise<any[]> {
    return allAsync(sql, params);
  },

  exec(sql: string): Promise<void> {
    return execAsync(sql);
  },
};

/**
 * 初始化基础数据（功法/丹药/法宝/灵宠/药材/任务/成就）
 */
export async function initBaseData(): Promise<void> {
  const skillsCount = await getAsync('SELECT COUNT(*) as count FROM skills') as { count: number };
  if (skillsCount.count === 0) {
    const skills = [
      { id: 'skill-001', name: '吐纳功', description: '基础吐纳功法，增加步数真气获取', type: 'qi_bonus', effect_type: 'steps', effect_value: 0.1, required_realm: 0, price: 0, price_currency: 'copper', is_vip_only: 0 },
      { id: 'skill-002', name: '御风诀', description: '御风而行，增加跑步真气获取', type: 'qi_bonus', effect_type: 'running', effect_value: 0.2, required_realm: 7, price: 500, price_currency: 'copper', is_vip_only: 0 },
      { id: 'skill-003', name: '铁布衫', description: '外家硬功，增加力量训练真气获取', type: 'qi_bonus', effect_type: 'exercise', effect_value: 0.3, required_realm: 10, price: 5, price_currency: 'silver', is_vip_only: 0 },
      { id: 'skill-004', name: '九阳神功', description: '至阳内功，综合真气加成', type: 'qi_bonus', effect_type: 'all', effect_value: 0.25, required_realm: 13, price: 1, price_currency: 'gold', is_vip_only: 1 },
      { id: 'skill-005', name: '凌波微步', description: '轻功绝学，增加步数上限', type: 'limit_bonus', effect_type: 'steps', effect_value: 0.2, required_realm: 7, price: 1000, price_currency: 'copper', is_vip_only: 0 },
      { id: 'skill-006', name: '小周天', description: '打通小周天，真气恢复加速', type: 'qi_bonus', effect_type: 'sleep', effect_value: 0.5, required_realm: 7, price: 0, price_currency: 'copper', is_vip_only: 0 },
      { id: 'skill-007', name: '大周天', description: '打通大周天，真气大幅增加', type: 'qi_bonus', effect_type: 'all', effect_value: 0.15, required_realm: 10, price: 8, price_currency: 'silver', is_vip_only: 1 },
      { id: 'skill-008', name: '龟息功', description: '休眠功法，闭关修炼时效果提升', type: 'special', effect_type: 'seclusion', effect_value: 0.5, required_realm: 7, price: 500, price_currency: 'copper', is_vip_only: 0 },
    ];
    for (const s of skills) {
      await runAsync(
        `INSERT INTO skills (id, name, description, type, effect_type, effect_value, required_realm, price, price_currency, is_vip_only)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id = id`,
        [s.id, s.name, s.description, s.type, s.effect_type, s.effect_value, s.required_realm, s.price, s.price_currency, s.is_vip_only]
      );
    }
  }

  const pillsCount = await getAsync('SELECT COUNT(*) as count FROM pills') as { count: number };
  if (pillsCount.count === 0) {
    const pills = [
      { id: 'pill-001', name: '聚气丹', description: '当日真气翻倍', effect_type: 'qi_double', effect_value: 2, duration_hours: 24, price: 300, price_currency: 'copper' },
      { id: 'pill-002', name: '破境丹', description: '突破任务难度降低20%', effect_type: 'breakthrough_ease', effect_value: 0.8, duration_hours: 24, price: 600, price_currency: 'copper' },
      { id: 'pill-003', name: '护心丹', description: '天劫惩罚减半', effect_type: 'tribulation_reduce', effect_value: 0.5, duration_hours: 24, price: 3, price_currency: 'silver' },
      { id: 'pill-004', name: '精力丹', description: '运动加成提升50%', effect_type: 'exercise_bonus', effect_value: 1.5, duration_hours: 24, price: 400, price_currency: 'copper' },
      { id: 'pill-005', name: '安神丹', description: '睡眠真气翻倍', effect_type: 'sleep_bonus', effect_value: 2, duration_hours: 24, price: 500, price_currency: 'copper' },
    ];
    for (const p of pills) {
      await runAsync(
        `INSERT INTO pills (id, name, description, effect_type, effect_value, duration_hours, price, price_currency)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id = id`,
        [p.id, p.name, p.description, p.effect_type, p.effect_value, p.duration_hours, p.price, p.price_currency]
      );
    }
  }

  const artifactsCount = await getAsync('SELECT COUNT(*) as count FROM artifacts') as { count: number };
  if (artifactsCount.count === 0) {
    const artifacts = [
      { id: 'artifact-001', name: '青锋剑', description: '基础飞剑，增加步数加成', rarity: 'common', type: 'weapon', effect_type: 'steps', effect_value: 0.1, required_realm: 0, price: 500, price_currency: 'copper' },
      { id: 'artifact-002', name: '碧玉镯', description: '灵玉手镯，增加修炼效率', rarity: 'common', type: 'accessory', effect_type: 'all', effect_value: 0.05, required_realm: 3, price: 800, price_currency: 'copper' },
      { id: 'artifact-003', name: '离火扇', description: '蕴含离火之力的宝扇，增加运动加成', rarity: 'rare', type: 'weapon', effect_type: 'exercise', effect_value: 0.2, required_realm: 7, price: 2, price_currency: 'silver' },
      { id: 'artifact-004', name: '玄冰甲', description: '万年玄冰所制护甲，减少天劫伤害', rarity: 'rare', type: 'accessory', effect_type: 'tribulation_reduce', effect_value: 0.3, required_realm: 10, price: 5, price_currency: 'silver' },
      { id: 'artifact-005', name: '太极图', description: '无上至宝，综合加成大幅提升', rarity: 'legendary', type: 'accessory', effect_type: 'all', effect_value: 0.2, required_realm: 13, price: 1, price_currency: 'gold' },
      { id: 'artifact-006', name: '捆仙绳', description: '仙家绳索，步数加成翻倍', rarity: 'epic', type: 'accessory', effect_type: 'steps', effect_value: 0.3, required_realm: 10, price: 8, price_currency: 'silver' },
    ];
    for (const a of artifacts) {
      await runAsync(
        `INSERT INTO artifacts (id, name, description, rarity, type, effect_type, effect_value, required_realm, price, price_currency)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id = id`,
        [a.id, a.name, a.description, a.rarity, a.type, a.effect_type, a.effect_value, a.required_realm, a.price, a.price_currency]
      );
    }
  }

  const petsCount = await getAsync('SELECT COUNT(*) as count FROM pets') as { count: number };
  if (petsCount.count === 0) {
    const pets = [
      { id: 'pet-001', name: '灵兔', description: '温柔的灵宠，增加步数获取', rarity: 'common', type: 'beast', effect_type: 'steps', effect_value: 0.1, required_realm: 0, price: 300, price_currency: 'copper' },
      { id: 'pet-002', name: '青鸟', description: '灵动的飞鸟，增加运动加成', rarity: 'common', type: 'bird', effect_type: 'exercise', effect_value: 0.1, required_realm: 0, price: 300, price_currency: 'copper' },
      { id: 'pet-003', name: '灵狐', description: '聪慧的狐狸，综合加成', rarity: 'rare', type: 'beast', effect_type: 'all', effect_value: 0.08, required_realm: 5, price: 1000, price_currency: 'copper' },
      { id: 'pet-004', name: '白鹤', description: '仙风道骨的白鹤，睡眠加成', rarity: 'rare', type: 'bird', effect_type: 'sleep', effect_value: 0.3, required_realm: 7, price: 2, price_currency: 'silver' },
      { id: 'pet-005', name: '青龙', description: '神兽青龙，全方位大幅加成', rarity: 'legendary', type: 'beast', effect_type: 'all', effect_value: 0.2, required_realm: 13, price: 2, price_currency: 'gold' },
      { id: 'pet-006', name: '九尾灵狐', description: '千年灵狐，突破成功率提升', rarity: 'epic', type: 'beast', effect_type: 'breakthrough_ease', effect_value: 0.2, required_realm: 10, price: 10, price_currency: 'silver' },
    ];
    for (const p of pets) {
      await runAsync(
        `INSERT INTO pets (id, name, description, rarity, type, effect_type, effect_value, required_realm, price, price_currency)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id = id`,
        [p.id, p.name, p.description, p.rarity, p.type, p.effect_type, p.effect_value, p.required_realm, p.price, p.price_currency]
      );
    }
  }

  const herbsCount = await getAsync('SELECT COUNT(*) as count FROM herbs') as { count: number };
  if (herbsCount.count === 0) {
    const herbs = [
      { id: 'herb-001', name: '灵草', description: '基础灵草，可用于炼丹', rarity: 'common', type: 'material', effect_type: 'material', effect_value: 1, required_realm: 0, price: 50, price_currency: 'copper' },
      { id: 'herb-002', name: '人参', description: '百年老参，大补元气', rarity: 'common', type: 'material', effect_type: 'qi_bonus', effect_value: 1.1, required_realm: 0, price: 100, price_currency: 'copper' },
      { id: 'herb-003', name: '灵芝', description: '仙灵芝草，提升修炼效率', rarity: 'rare', type: 'material', effect_type: 'all', effect_value: 1.15, required_realm: 5, price: 300, price_currency: 'copper' },
      { id: 'herb-004', name: '朱果', description: '火红灵果，增加火属性功法效果', rarity: 'rare', type: 'spirit', effect_type: 'fire', effect_value: 1.2, required_realm: 7, price: 500, price_currency: 'copper' },
      { id: 'herb-005', name: '冰莲', description: '极寒冰莲，增加冰属性功法效果', rarity: 'rare', type: 'spirit', effect_type: 'ice', effect_value: 1.2, required_realm: 7, price: 500, price_currency: 'copper' },
      { id: 'herb-006', name: '九叶莲', description: '仙品药材，综合大幅提升', rarity: 'epic', type: 'material', effect_type: 'all', effect_value: 1.3, required_realm: 10, price: 3, price_currency: 'silver' },
      { id: 'herb-007', name: '万年玉髓', description: '天地灵髓，极品炼丹材料', rarity: 'legendary', type: 'mineral', effect_type: 'all', effect_value: 1.5, required_realm: 13, price: 1, price_currency: 'gold' },
      { id: 'herb-008', name: '雷击木', description: '承受天雷的灵木，炼制雷系法宝', rarity: 'epic', type: 'wood', effect_type: 'thunder', effect_value: 1.25, required_realm: 10, price: 5, price_currency: 'silver' },
    ];
    for (const h of herbs) {
      await runAsync(
        `INSERT INTO herbs (id, name, description, rarity, type, effect_type, effect_value, required_realm, price, price_currency)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id = id`,
        [h.id, h.name, h.description, h.rarity, h.type, h.effect_type, h.effect_value, h.required_realm, h.price, h.price_currency]
      );
    }
  }

  const tasksCount = await getAsync('SELECT COUNT(*) as count FROM tasks') as { count: number };
  if (tasksCount.count === 0) {
    const tasks = [
      { id: 'task-d001', name: '散步悟道', description: '今日步数达到1000步', type: 'daily_steps', category: 'daily', target_value: 1000, reward_copper: 30, reward_silver: 0, reward_gold: 0, reward_qi: 20, reward_stones: 0, required_realm: 0 },
      { id: 'task-d002', name: '吐纳养息', description: '今日睡眠达到7小时', type: 'daily_sleep', category: 'daily', target_value: 7, reward_copper: 40, reward_silver: 0, reward_gold: 0, reward_qi: 30, reward_stones: 0, required_realm: 0 },
      { id: 'task-d003', name: '活动筋骨', description: '今日运动15分钟以上', type: 'daily_exercise', category: 'daily', target_value: 15, reward_copper: 40, reward_silver: 0, reward_gold: 0, reward_qi: 30, reward_stones: 0, required_realm: 0 },
      { id: 'task-d004', name: '每日签到', description: '完成每日签到', type: 'daily_checkin', category: 'daily', target_value: 1, reward_copper: 30, reward_silver: 0, reward_gold: 0, reward_qi: 10, reward_stones: 0, required_realm: 0 },
      { id: 'task-d005', name: '闲庭信步', description: '今日步数达到5000步', type: 'daily_steps', category: 'daily', target_value: 5000, reward_copper: 100, reward_silver: 0, reward_gold: 0, reward_qi: 80, reward_stones: 0, required_realm: 0 },
      { id: 'task-d006', name: '安神入定', description: '今日睡眠达到8小时', type: 'daily_sleep', category: 'daily', target_value: 8, reward_copper: 80, reward_silver: 1, reward_gold: 0, reward_qi: 80, reward_stones: 0, required_realm: 0 },
      { id: 'task-d007', name: '苦修不辍', description: '今日运动30分钟以上', type: 'daily_exercise', category: 'daily', target_value: 30, reward_copper: 100, reward_silver: 1, reward_gold: 0, reward_qi: 100, reward_stones: 0, required_realm: 0 },
      { id: 'task-d008', name: '采购灵材', description: '在商城购买任意物品', type: 'daily_buy', category: 'daily', target_value: 1, reward_copper: 50, reward_silver: 0, reward_gold: 0, reward_qi: 50, reward_stones: 0, required_realm: 0 },
      { id: 'task-d009', name: '日行千里', description: '今日步数达到10000步', type: 'daily_steps', category: 'daily', target_value: 10000, reward_copper: 200, reward_silver: 2, reward_gold: 0, reward_qi: 200, reward_stones: 0, required_realm: 1 },
      { id: 'task-d010', name: '勇闯天劫', description: '成功完成一次天劫', type: 'daily_trial', category: 'daily', target_value: 1, reward_copper: 150, reward_silver: 1, reward_gold: 0, reward_qi: 150, reward_stones: 0, required_realm: 3 },
      { id: 'task-w001', name: '周行万里', description: '本周累计步数达到50000步', type: 'weekly_steps', category: 'weekly', target_value: 50000, reward_copper: 300, reward_silver: 3, reward_gold: 0, reward_qi: 2000, reward_stones: 0, required_realm: 0 },
      { id: 'task-w002', name: '勤修不倦', description: '本周运动5天以上', type: 'weekly_exercise_days', category: 'weekly', target_value: 5, reward_copper: 200, reward_silver: 2, reward_gold: 0, reward_qi: 1500, reward_stones: 0, required_realm: 0 },
      { id: 'task-w003', name: '道心通明', description: '本周睡眠达标5天以上(7h+)', type: 'weekly_sleep_days', category: 'weekly', target_value: 5, reward_copper: 200, reward_silver: 1, reward_gold: 0, reward_qi: 1000, reward_stones: 0, required_realm: 0 },
      { id: 'task-w004', name: '历劫修真', description: '本周成功渡劫3次', type: 'weekly_trials', category: 'weekly', target_value: 3, reward_copper: 300, reward_silver: 5, reward_gold: 0, reward_qi: 3000, reward_stones: 0, required_realm: 3 },
      { id: 'task-w005', name: '签到修行', description: '本周签到5天以上', type: 'weekly_checkin', category: 'weekly', target_value: 5, reward_copper: 200, reward_silver: 1, reward_gold: 0, reward_qi: 1000, reward_stones: 0, required_realm: 0 },
      { id: 'task-m001', name: '月度苦修', description: '本月累计步数达到200000步', type: 'monthly_steps', category: 'monthly', target_value: 200000, reward_copper: 500, reward_silver: 5, reward_gold: 0, reward_qi: 5000, reward_stones: 0, required_realm: 0 },
      { id: 'task-m002', name: '持之以恒', description: '本月运动20天以上', type: 'monthly_exercise_days', category: 'monthly', target_value: 20, reward_copper: 500, reward_silver: 3, reward_gold: 0, reward_qi: 3000, reward_stones: 0, required_realm: 0 },
      { id: 'task-m003', name: '月度签到', description: '本月签到20天以上', type: 'monthly_checkin', category: 'monthly', target_value: 20, reward_copper: 300, reward_silver: 2, reward_gold: 0, reward_qi: 2000, reward_stones: 0, required_realm: 0 },
      { id: 'task-m004', name: '天劫洗礼', description: '本月成功渡劫10次', type: 'monthly_trials', category: 'monthly', target_value: 10, reward_copper: 0, reward_silver: 10, reward_gold: 0, reward_qi: 8000, reward_stones: 0, required_realm: 5 },
      { id: 'task-m005', name: '破境飞升', description: '本月完成一次境界突破', type: 'monthly_breakthrough', category: 'monthly', target_value: 1, reward_copper: 0, reward_silver: 0, reward_gold: 1, reward_qi: 10000, reward_stones: 0, required_realm: 7 },
    ];
    for (const t of tasks) {
      await runAsync(
        `INSERT INTO tasks (id, name, description, type, category, target_value, reward_copper, reward_silver, reward_gold, reward_qi, reward_stones, required_realm)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id = id`,
        [t.id, t.name, t.description, t.type, t.category, t.target_value, t.reward_copper, t.reward_silver, t.reward_gold, t.reward_qi, t.reward_stones, t.required_realm]
      );
    }
  }

  const achCount = await getAsync('SELECT COUNT(*) as count FROM achievements') as { count: number };
  if (achCount.count === 0) {
    const achievements = [
      { id: 'ach-001', name: '修仙入门', description: '累计步数达到10000步', icon: 'directions_walk', target_type: 'total_steps', target_value: 10000, reward_copper: 300, reward_silver: 0, reward_gold: 0, reward_qi: 500, reward_stones: 50, reward_vip_days: 0 },
      { id: 'ach-002', name: '健步如飞', description: '累计步数达到100000步', icon: 'directions_run', target_type: 'total_steps', target_value: 100000, reward_copper: 0, reward_silver: 5, reward_gold: 0, reward_qi: 2000, reward_stones: 200, reward_vip_days: 0 },
      { id: 'ach-003', name: '一步登天', description: '累计步数达到1000000步', icon: 'rocket_launch', target_type: 'total_steps', target_value: 1000000, reward_copper: 0, reward_silver: 0, reward_gold: 1, reward_qi: 10000, reward_stones: 1000, reward_vip_days: 30 },
      { id: 'ach-004', name: '筑基成功', description: '达到筑基境界', icon: 'auto_awesome', target_type: 'realm', target_value: 7, reward_copper: 0, reward_silver: 10, reward_gold: 0, reward_qi: 5000, reward_stones: 500, reward_vip_days: 7 },
      { id: 'ach-005', name: '金丹大道', description: '达到金丹境界', icon: 'wb_sunny', target_type: 'realm', target_value: 10, reward_copper: 0, reward_silver: 0, reward_gold: 1, reward_qi: 10000, reward_stones: 1000, reward_vip_days: 30 },
      { id: 'ach-006', name: '得道飞升', description: '达到元婴境界', icon: 'flight', target_type: 'realm', target_value: 13, reward_copper: 0, reward_silver: 0, reward_gold: 5, reward_qi: 50000, reward_stones: 5000, reward_vip_days: 90 },
      { id: 'ach-007', name: '万人敬仰', description: '仙榜排名第一', icon: 'emoji_events', target_type: 'rank_1', target_value: 1, reward_copper: 0, reward_silver: 0, reward_gold: 3, reward_qi: 20000, reward_stones: 2000, reward_vip_days: 30 },
      { id: 'ach-008', name: '富甲一方', description: '累计获得100000铜钱', icon: 'diamond', target_type: 'total_copper', target_value: 100000, reward_copper: 0, reward_silver: 20, reward_gold: 0, reward_qi: 0, reward_stones: 0, reward_vip_days: 7 },
    ];
    for (const a of achievements) {
      await runAsync(
        `INSERT INTO achievements (id, name, description, icon, target_type, target_value, reward_copper, reward_silver, reward_gold, reward_qi, reward_stones, reward_vip_days)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id = id`,
        [a.id, a.name, a.description, a.icon, a.target_type, a.target_value, a.reward_copper, a.reward_silver, a.reward_gold, a.reward_qi, a.reward_stones, a.reward_vip_days]
      );
    }
  }
  console.log('✅ Base data initialized successfully');
}

/**
 * MySQL 模式下无操作（用于兼容旧 API）
 */
export function saveDatabase(): void {
  // no-op: MySQL 自动持久化
}

/**
 * 获取底层连接池（供特殊场景使用）
 */
export function getPool(): mysql.Pool {
  return pool;
}

export function getDb(): mysql.Pool {
  return pool;
}

export default db;