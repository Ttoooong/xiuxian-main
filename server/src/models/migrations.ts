import db from './database';
import crypto from 'crypto';

export interface Migration {
  version: number;
  name: string;
  up: () => void;
  down?: () => void;
}

const migrations: Migration[] = [
  {
    version: 1,
    name: 'add_claimed_at_to_user_achievements',
    up: () => {
      try {
        db.exec(`ALTER TABLE user_achievements ADD COLUMN claimed_at DATETIME`);
      } catch {
        // Column may already exist
      }
    },
    down: () => {
      // SQLite 不支持 DROP COLUMN（< 3.35），回滚需重建表
      console.log('Migration 1 rollback: requires table rebuild, skipping');
    },
  },
  {
    version: 2,
    name: 'add_copper_silver_gold_currency',
    up: () => {
      try {
        // Add currency columns to user_cultivation
        db.exec(`ALTER TABLE user_cultivation ADD COLUMN copper INTEGER DEFAULT 0`);
        db.exec(`ALTER TABLE user_cultivation ADD COLUMN silver INTEGER DEFAULT 0`);
        db.exec(`ALTER TABLE user_cultivation ADD COLUMN gold INTEGER DEFAULT 0`);
        // Convert existing stones to copper (1:1 migration)
        db.exec(`UPDATE user_cultivation SET copper = stones WHERE copper = 0 OR copper IS NULL`);
        // Add currency reward columns to tasks
        db.exec(`ALTER TABLE tasks ADD COLUMN category VARCHAR(20) DEFAULT 'daily'`);
        db.exec(`ALTER TABLE tasks ADD COLUMN reward_copper INTEGER DEFAULT 0`);
        db.exec(`ALTER TABLE tasks ADD COLUMN reward_silver INTEGER DEFAULT 0`);
        db.exec(`ALTER TABLE tasks ADD COLUMN reward_gold INTEGER DEFAULT 0`);
        // Add currency reward columns to achievements
        db.exec(`ALTER TABLE achievements ADD COLUMN reward_copper INTEGER DEFAULT 0`);
        db.exec(`ALTER TABLE achievements ADD COLUMN reward_silver INTEGER DEFAULT 0`);
        db.exec(`ALTER TABLE achievements ADD COLUMN reward_gold INTEGER DEFAULT 0`);
        db.exec(`ALTER TABLE achievements ADD COLUMN reward_qi INTEGER DEFAULT 0`);
        // Add period_key to user_tasks for weekly task support
        db.exec(`ALTER TABLE user_tasks ADD COLUMN period_key VARCHAR(20) DEFAULT ''`);
        // Add price_currency to shop items
        db.exec(`ALTER TABLE skills ADD COLUMN price_currency VARCHAR(10) DEFAULT 'copper'`);
        db.exec(`ALTER TABLE pills ADD COLUMN price_currency VARCHAR(10) DEFAULT 'copper'`);
        db.exec(`ALTER TABLE artifacts ADD COLUMN price_currency VARCHAR(10) DEFAULT 'copper'`);
        db.exec(`ALTER TABLE pets ADD COLUMN price_currency VARCHAR(10) DEFAULT 'copper'`);
        db.exec(`ALTER TABLE herbs ADD COLUMN price_currency VARCHAR(10) DEFAULT 'copper'`);
        // Update checkin_records: rename stones_bonus to copper_bonus
        try { db.exec(`ALTER TABLE checkin_records RENAME COLUMN stones_bonus TO copper_bonus`); } catch {}
        // Update heaven_trial_types
        try { db.exec(`ALTER TABLE heaven_trial_types ADD COLUMN base_reward_copper INTEGER DEFAULT 0`); } catch {}
        try { db.exec(`ALTER TABLE heaven_trial_types ADD COLUMN base_reward_silver INTEGER DEFAULT 0`); } catch {}
        // Update user_heaven_trials
        try { db.exec(`ALTER TABLE user_heaven_trials ADD COLUMN reward_copper INTEGER DEFAULT 0`); } catch {}
        try { db.exec(`ALTER TABLE user_heaven_trials ADD COLUMN reward_silver INTEGER DEFAULT 0`); } catch {}
      } catch {
        // Columns may already exist
      }
    },
    down: () => {
      console.log('Migration 2 rollback: requires table rebuild, skipping');
    },
  },
  {
    version: 3,
    name: 'add_monthly_tasks_and_rich_task_system',
    up: () => {
      try {
        // 备份旧任务数据，防止丢失
        db.exec(`CREATE TABLE IF NOT EXISTS tasks_backup_v3 AS SELECT * FROM tasks`);
        db.exec(`CREATE TABLE IF NOT EXISTS user_tasks_backup_v3 AS SELECT * FROM user_tasks`);

        // Delete old tasks and user_tasks to replace with new rich task system
        db.exec(`DELETE FROM user_tasks`);
        db.exec(`DELETE FROM tasks`);

        // Insert new daily tasks · 凡级
        const tasks = [
          { id: 'task-d001', name: '散步悟道', desc: '今日步数达到1000步', type: 'daily_steps', cat: 'daily', target: 1000, rc: 30, rs: 0, rg: 0, rq: 20, realm: 0 },
          { id: 'task-d002', name: '吐纳养息', desc: '今日睡眠达到7小时', type: 'daily_sleep', cat: 'daily', target: 7, rc: 40, rs: 0, rg: 0, rq: 30, realm: 0 },
          { id: 'task-d003', name: '活动筋骨', desc: '今日运动15分钟以上', type: 'daily_exercise', cat: 'daily', target: 15, rc: 40, rs: 0, rg: 0, rq: 30, realm: 0 },
          { id: 'task-d004', name: '每日签到', desc: '完成每日签到', type: 'daily_checkin', cat: 'daily', target: 1, rc: 30, rs: 0, rg: 0, rq: 10, realm: 0 },
          { id: 'task-d005', name: '闲庭信步', desc: '今日步数达到5000步', type: 'daily_steps', cat: 'daily', target: 5000, rc: 100, rs: 0, rg: 0, rq: 80, realm: 0 },
          { id: 'task-d006', name: '安神入定', desc: '今日睡眠达到8小时', type: 'daily_sleep', cat: 'daily', target: 8, rc: 80, rs: 1, rg: 0, rq: 80, realm: 0 },
          { id: 'task-d007', name: '苦修不辍', desc: '今日运动30分钟以上', type: 'daily_exercise', cat: 'daily', target: 30, rc: 100, rs: 1, rg: 0, rq: 100, realm: 0 },
          { id: 'task-d008', name: '采购灵材', desc: '在商城购买任意物品', type: 'daily_buy', cat: 'daily', target: 1, rc: 50, rs: 0, rg: 0, rq: 50, realm: 0 },
          { id: 'task-d009', name: '日行千里', desc: '今日步数达到10000步', type: 'daily_steps', cat: 'daily', target: 10000, rc: 200, rs: 2, rg: 0, rq: 200, realm: 1 },
          { id: 'task-d010', name: '勇闯天劫', desc: '成功完成一次天劫', type: 'daily_trial', cat: 'daily', target: 1, rc: 150, rs: 1, rg: 0, rq: 150, realm: 3 },
          // Weekly
          { id: 'task-w001', name: '周行万里', desc: '本周累计步数达到50000步', type: 'weekly_steps', cat: 'weekly', target: 50000, rc: 300, rs: 3, rg: 0, rq: 2000, realm: 0 },
          { id: 'task-w002', name: '勤修不倦', desc: '本周运动5天以上', type: 'weekly_exercise_days', cat: 'weekly', target: 5, rc: 200, rs: 2, rg: 0, rq: 1500, realm: 0 },
          { id: 'task-w003', name: '道心通明', desc: '本周睡眠达标5天以上(7h+)', type: 'weekly_sleep_days', cat: 'weekly', target: 5, rc: 200, rs: 1, rg: 0, rq: 1000, realm: 0 },
          { id: 'task-w004', name: '历劫修真', desc: '本周成功渡劫3次', type: 'weekly_trials', cat: 'weekly', target: 3, rc: 300, rs: 5, rg: 0, rq: 3000, realm: 3 },
          { id: 'task-w005', name: '签到修行', desc: '本周签到5天以上', type: 'weekly_checkin', cat: 'weekly', target: 5, rc: 200, rs: 1, rg: 0, rq: 1000, realm: 0 },
          // Monthly
          { id: 'task-m001', name: '月度苦修', desc: '本月累计步数达到200000步', type: 'monthly_steps', cat: 'monthly', target: 200000, rc: 500, rs: 5, rg: 0, rq: 5000, realm: 0 },
          { id: 'task-m002', name: '持之以恒', desc: '本月运动20天以上', type: 'monthly_exercise_days', cat: 'monthly', target: 20, rc: 500, rs: 3, rg: 0, rq: 3000, realm: 0 },
          { id: 'task-m003', name: '月度签到', desc: '本月签到20天以上', type: 'monthly_checkin', cat: 'monthly', target: 20, rc: 300, rs: 2, rg: 0, rq: 2000, realm: 0 },
          { id: 'task-m004', name: '天劫洗礼', desc: '本月成功渡劫10次', type: 'monthly_trials', cat: 'monthly', target: 10, rc: 0, rs: 10, rg: 0, rq: 8000, realm: 5 },
          { id: 'task-m005', name: '破境飞升', desc: '本月完成一次境界突破', type: 'monthly_breakthrough', cat: 'monthly', target: 1, rc: 0, rs: 0, rg: 1, rq: 10000, realm: 7 },
        ];

        const stmt = db.prepare(
          'INSERT INTO tasks (id, name, description, type, category, target_value, reward_copper, reward_silver, reward_gold, reward_qi, reward_stones, required_realm) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)'
        );
        for (const t of tasks) {
          stmt.run([t.id, t.name, t.desc, t.type, t.cat, t.target, t.rc, t.rs, t.rg, t.rq, t.realm]);
        }
      } catch (e) {
        console.log('Migration v3 warning:', e);
      }
    },
    down: () => {
      // 从备份表恢复旧任务数据
      try {
        db.exec(`DELETE FROM user_tasks`);
        db.exec(`DELETE FROM tasks`);
        db.exec(`INSERT INTO tasks SELECT * FROM tasks_backup_v3`);
        db.exec(`INSERT INTO user_tasks SELECT * FROM user_tasks_backup_v3`);
        db.exec(`DROP TABLE IF EXISTS tasks_backup_v3`);
        db.exec(`DROP TABLE IF EXISTS user_tasks_backup_v3`);
      } catch (e) {
        console.log('Migration 3 rollback warning:', e);
      }
    },
  },
  {
    version: 4,
    name: 'add_quantity_to_orders',
    up: () => {
      try {
        db.exec(`ALTER TABLE orders ADD COLUMN quantity INTEGER DEFAULT 1`);
      } catch {
        // Column may already exist
      }
    },
    down: () => {
      console.log('Migration 4 rollback: requires table rebuild, skipping');
    },
  },
];

export function addMigration(migration: Migration): void {
  migrations.push(migration);
  migrations.sort((a, b) => a.version - b.version);
}

export function getMigrations(): Migration[] {
  return [...migrations];
}

export function runMigrations(): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      version INTEGER UNIQUE NOT NULL,
      name TEXT NOT NULL,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const appliedStmt = db.prepare('SELECT version FROM schema_migrations ORDER BY version');
  const appliedVersions = new Set<number>();
  while (appliedStmt.step()) {
    appliedVersions.add(appliedStmt.getAsObject().version as number);
  }
  appliedStmt.free();

  for (const migration of migrations) {
    if (!appliedVersions.has(migration.version)) {
      console.log(`Running migration ${migration.version}: ${migration.name}`);
      migration.up();
      db.prepare('INSERT INTO schema_migrations (id, version, name) VALUES (?, ?, ?)')
        .run(crypto.randomUUID(), migration.version, migration.name);
    }
  }
}

export function getCurrentVersion(): number {
  const stmt = db.prepare('SELECT MAX(version) as version FROM schema_migrations');
  if (stmt.step()) {
    const result = stmt.getAsObject();
    stmt.free();
    return (result.version as number) || 0;
  }
  stmt.free();
  return 0;
}
