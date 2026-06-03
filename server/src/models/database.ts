import initSqlJs, { Database as SqlJsDatabase, SqlJsStatic } from 'sql.js';
import path from 'path';
import fs from 'fs';
import { config } from '../config';

let SQL: SqlJsStatic;
let db: SqlJsDatabase;
let dbPath: string;

const DB_SAVE_DEBOUNCE_MS = 1000;

export function saveDatabase(): void {
  saveDatabaseDirect();
}

function saveDatabaseDirect(): void {
  if (!db || !dbPath) return;

  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  } catch (error) {
    console.error('Database save error:', error);
  }
}

// 备份单独调度，不在每次写入时执行
let lastBackupTime = 0;
const BACKUP_INTERVAL_MS = 60 * 60 * 1000; // 每小时备份一次

function maybeBackup(): void {
  if (!db || !dbPath) return;
  const now = Date.now();
  if (now - lastBackupTime < BACKUP_INTERVAL_MS) return;
  lastBackupTime = now;

  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    const backupPath = dbPath.replace('.db', `_backup_${now}.db`);
    fs.writeFileSync(backupPath, buffer);
    cleanOldBackups();
  } catch (error) {
    console.error('Database backup error:', error);
  }
}

function cleanOldBackups(): void {
  try {
    const backupDir = path.dirname(dbPath);
    const backupFiles = fs.readdirSync(backupDir)
      .filter(f => f.includes('_backup_') && f.endsWith('.db'))
      .map(f => ({
        name: f,
        time: fs.statSync(path.join(backupDir, f)).mtime.getTime()
      }))
      .sort((a, b) => b.time - a.time);
    
    backupFiles.slice(5).forEach(f => {
      fs.unlinkSync(path.join(backupDir, f.name));
    });
  } catch {
  }
}

let saveTimeout: NodeJS.Timeout | null = null;

function debouncedSaveDatabase(): void {
  if (saveTimeout) {
    clearTimeout(saveTimeout);
  }
  saveTimeout = setTimeout(() => {
    saveDatabase();
    saveTimeout = null;
  }, DB_SAVE_DEBOUNCE_MS);
}

// 初始化数据库
export async function initDatabaseAsync(): Promise<void> {
  SQL = await initSqlJs();
  
  // 确保数据目录存在
  dbPath = config.database.path;
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  // 如果数据库文件存在，加载它
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  // 启用外键约束（sql.js 默认关闭）
  db.run('PRAGMA foreign_keys = ON');

  // 创建表
  createTables();

  // 运行数据库迁移
  const { runMigrations, getCurrentVersion } = require('./migrations');
  const currentVersion = getCurrentVersion() || 1;
  runMigrations();

  console.log('✅ Database initialized successfully');
}

// 创建数据库表
function createTables(): void {
  // 迁移记录表
  db.run(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      version INTEGER UNIQUE NOT NULL,
      name TEXT NOT NULL,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 用户表
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username VARCHAR(50) UNIQUE NOT NULL,
      nickname VARCHAR(50),
      avatar VARCHAR(255),
      phone VARCHAR(20) UNIQUE,
      email VARCHAR(100) UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      status INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建用户表索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_users_status ON users(status)`);

  // 用户修仙数据表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_cultivation (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      realm_level INTEGER DEFAULT 0,
      realm_name VARCHAR(50) DEFAULT '凡人',
      total_qi INTEGER DEFAULT 0,
      current_qi INTEGER DEFAULT 0,
      copper INTEGER DEFAULT 0,
      silver INTEGER DEFAULT 0,
      gold INTEGER DEFAULT 0,
      stones INTEGER DEFAULT 0,
      breakthrough_count INTEGER DEFAULT 0,
      tribulation_count INTEGER DEFAULT 0,
      last_tribulation_date DATE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 创建 user_cultivation 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_cultivation_user_id ON user_cultivation(user_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_cultivation_realm_level ON user_cultivation(realm_level)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_cultivation_total_qi ON user_cultivation(total_qi)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_cultivation_copper ON user_cultivation(copper)`);

  // 每日真气记录表
  db.run(`
    CREATE TABLE IF NOT EXISTS daily_qi_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      record_date DATE NOT NULL,
      steps INTEGER DEFAULT 0,
      running_distance REAL DEFAULT 0,
      cycling_distance REAL DEFAULT 0,
      exercise_duration INTEGER DEFAULT 0,
      calories INTEGER DEFAULT 0,
      sleep_hours REAL DEFAULT 0,
      qi_earned INTEGER DEFAULT 0,
      qi_bonus INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, record_date)
    )
  `);

  // 创建 daily_qi_records 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_qi_records_user_date ON daily_qi_records(user_id, record_date)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_qi_records_date ON daily_qi_records(record_date)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_qi_records_user_date_range ON daily_qi_records(user_id, record_date DESC)`);

  // 突破任务表
  db.run(`
    CREATE TABLE IF NOT EXISTS breakthrough_tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      target_realm INTEGER NOT NULL,
      status VARCHAR(20) DEFAULT 'not_started',
      required_steps INTEGER DEFAULT 0,
      required_running REAL DEFAULT 0,
      required_cycling REAL DEFAULT 0,
      required_exercise INTEGER DEFAULT 0,
      current_steps INTEGER DEFAULT 0,
      current_running REAL DEFAULT 0,
      current_cycling REAL DEFAULT 0,
      current_exercise INTEGER DEFAULT 0,
      started_at DATETIME,
      completed_at DATETIME,
      expires_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 创建 breakthrough_tasks 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_breakthrough_user_status ON breakthrough_tasks(user_id, status)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_breakthrough_expires ON breakthrough_tasks(expires_at)`);

  // 宗门表
  db.run(`
    CREATE TABLE IF NOT EXISTS sects (
      id TEXT PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      description TEXT,
      leader_id TEXT,
      level INTEGER DEFAULT 1,
      total_qi INTEGER DEFAULT 0,
      member_count INTEGER DEFAULT 0,
      max_members INTEGER DEFAULT 50,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (leader_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  // 创建 sects 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_sects_name ON sects(name)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_sects_leader ON sects(leader_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_sects_level_qi ON sects(level DESC, total_qi DESC)`);

  // 宗门成员表
  db.run(`
    CREATE TABLE IF NOT EXISTS sect_members (
      id TEXT PRIMARY KEY,
      sect_id TEXT NOT NULL,
      user_id TEXT NOT NULL UNIQUE,
      role VARCHAR(20) DEFAULT 'member',
      joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sect_id) REFERENCES sects(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 创建 sect_members 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_sect_members_sect_id ON sect_members(sect_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_sect_members_user_id ON sect_members(user_id)`);

  // 功法表
  db.run(`
    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      description TEXT,
      type VARCHAR(50) NOT NULL,
      effect_type VARCHAR(50) NOT NULL,
      effect_value REAL NOT NULL,
      required_realm INTEGER DEFAULT 0,
      price INTEGER DEFAULT 0,
      price_currency VARCHAR(10) DEFAULT 'copper',
      is_vip_only INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 用户功法表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_skills (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      skill_id TEXT NOT NULL,
      level INTEGER DEFAULT 1,
      acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE,
      UNIQUE(user_id, skill_id)
    )
  `);

  // 创建 user_skills 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_user_skills_user_id ON user_skills(user_id)`);

  // 丹药表
  db.run(`
    CREATE TABLE IF NOT EXISTS pills (
      id TEXT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      description TEXT,
      effect_type VARCHAR(50) NOT NULL,
      effect_value REAL NOT NULL,
      duration_hours INTEGER DEFAULT 24,
      price INTEGER DEFAULT 0,
      price_currency VARCHAR(10) DEFAULT 'copper',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 用户丹药表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_pills (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      pill_id TEXT NOT NULL,
      quantity INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (pill_id) REFERENCES pills(id) ON DELETE CASCADE,
      UNIQUE(user_id, pill_id)
    )
  `);

  // 创建 user_pills 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_user_pills_user_id ON user_pills(user_id)`);

  // 丹药效果记录表
  db.run(`
    CREATE TABLE IF NOT EXISTS pill_effects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      pill_id TEXT NOT NULL,
      effect_type VARCHAR(50) NOT NULL,
      effect_value REAL NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (pill_id) REFERENCES pills(id) ON DELETE CASCADE
    )
  `);

  // 创建 pill_effects 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_pill_effects_user_expires ON pill_effects(user_id, expires_at)`);

  // 排行榜缓存表
  db.run(`
    CREATE TABLE IF NOT EXISTS leaderboard_cache (
      id TEXT PRIMARY KEY,
      board_type VARCHAR(50) NOT NULL,
      user_id TEXT NOT NULL,
      rank INTEGER,
      score INTEGER,
      extra_data TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(board_type, user_id)
    )
  `);

  // 好友关系表
  db.run(`
    CREATE TABLE IF NOT EXISTS friendships (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      friend_id TEXT NOT NULL,
      status VARCHAR(20) DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (friend_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, friend_id)
    )
  `);

  // 创建 friendships 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_friendships_user_id ON friendships(user_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_friendships_friend_id ON friendships(friend_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_friendships_status ON friendships(status)`);

  // VIP会员表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_vip (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      level INTEGER DEFAULT 0,
      expire_at DATETIME,
      auto_renew INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 创建 user_vip 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_user_vip_expire ON user_vip(expire_at)`);

  // 充值订单表
  db.run(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      order_type VARCHAR(50) NOT NULL,
      product_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      currency VARCHAR(10) DEFAULT 'CNY',
      status VARCHAR(20) DEFAULT 'pending',
      payment_method VARCHAR(50),
      transaction_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      paid_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 创建 orders 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_orders_user_status ON orders(user_id, status)`);

  // 用户设置表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_settings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      notification_enabled INTEGER DEFAULT 1,
      tribulation_reminder INTEGER DEFAULT 1,
      friend_request_notify INTEGER DEFAULT 1,
      sect_invite_notify INTEGER DEFAULT 1,
      language VARCHAR(10) DEFAULT 'zh_CN',
      theme VARCHAR(20) DEFAULT 'auto',
      onboarding_completed INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 用户反馈表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_feedbacks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type VARCHAR(50) NOT NULL,
      content TEXT NOT NULL,
      images TEXT,
      status VARCHAR(20) DEFAULT 'pending',
      reply TEXT,
      replied_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 创建 user_feedbacks 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_feedbacks_user_id ON user_feedbacks(user_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_feedbacks_status ON user_feedbacks(status)`);

  // 法宝表
  db.run(`
    CREATE TABLE IF NOT EXISTS artifacts (
      id TEXT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      description TEXT,
      rarity VARCHAR(20) DEFAULT 'common',
      type VARCHAR(50) NOT NULL,
      effect_type VARCHAR(50) NOT NULL,
      effect_value REAL NOT NULL,
      required_realm INTEGER DEFAULT 0,
      price INTEGER DEFAULT 0,
      price_currency VARCHAR(10) DEFAULT 'copper',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 用户法宝表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_artifacts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      artifact_id TEXT NOT NULL,
      quantity INTEGER DEFAULT 0,
      equipped INTEGER DEFAULT 0,
      acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (artifact_id) REFERENCES artifacts(id) ON DELETE CASCADE,
      UNIQUE(user_id, artifact_id)
    )
  `);

  // 创建 user_artifacts 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_user_artifacts_user_id ON user_artifacts(user_id)`);

  // 灵宠表
  db.run(`
    CREATE TABLE IF NOT EXISTS pets (
      id TEXT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      description TEXT,
      rarity VARCHAR(20) DEFAULT 'common',
      type VARCHAR(50) NOT NULL,
      effect_type VARCHAR(50) NOT NULL,
      effect_value REAL NOT NULL,
      required_realm INTEGER DEFAULT 0,
      price INTEGER DEFAULT 0,
      price_currency VARCHAR(10) DEFAULT 'copper',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 用户灵宠表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_pets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      pet_id TEXT NOT NULL,
      name VARCHAR(100) NOT NULL,
      level INTEGER DEFAULT 1,
      exp INTEGER DEFAULT 0,
      acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, pet_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE
    )
  `);

  // 创建 user_pets 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_user_pets_user_id ON user_pets(user_id)`);

  // 药材表
  db.run(`
    CREATE TABLE IF NOT EXISTS herbs (
      id TEXT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      description TEXT,
      rarity VARCHAR(20) DEFAULT 'common',
      type VARCHAR(50) NOT NULL,
      effect_type VARCHAR(50) NOT NULL,
      effect_value REAL NOT NULL,
      required_realm INTEGER DEFAULT 0,
      price INTEGER DEFAULT 0,
      price_currency VARCHAR(10) DEFAULT 'copper',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 用户药材表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_herbs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      herb_id TEXT NOT NULL,
      quantity INTEGER DEFAULT 0,
      acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (herb_id) REFERENCES herbs(id) ON DELETE CASCADE,
      UNIQUE(user_id, herb_id)
    )
  `);

  // 创建 user_herbs 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_user_herbs_user_id ON user_herbs(user_id)`);

  // 任务表
  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      description TEXT,
      type VARCHAR(50) NOT NULL,
      category VARCHAR(20) NOT NULL DEFAULT 'daily',
      target_value INTEGER NOT NULL,
      reward_copper INTEGER DEFAULT 0,
      reward_silver INTEGER DEFAULT 0,
      reward_gold INTEGER DEFAULT 0,
      reward_qi INTEGER DEFAULT 0,
      reward_stones INTEGER DEFAULT 0,
      required_realm INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 用户任务表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      task_id TEXT NOT NULL,
      period_key VARCHAR(20) NOT NULL DEFAULT '',
      progress INTEGER DEFAULT 0,
      completed INTEGER DEFAULT 0,
      claimed INTEGER DEFAULT 0,
      started_at DATETIME,
      completed_at DATETIME,
      claimed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      UNIQUE(user_id, task_id, period_key)
    )
  `);

  // 创建 user_tasks 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_user_tasks_user_id ON user_tasks(user_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_user_tasks_completed ON user_tasks(completed)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_user_tasks_period ON user_tasks(user_id, period_key)`);

  // 成就表
  db.run(`
    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      description TEXT,
      icon VARCHAR(50),
      target_type VARCHAR(50) NOT NULL,
      target_value INTEGER NOT NULL,
      reward_copper INTEGER DEFAULT 0,
      reward_silver INTEGER DEFAULT 0,
      reward_gold INTEGER DEFAULT 0,
      reward_qi INTEGER DEFAULT 0,
      reward_stones INTEGER DEFAULT 0,
      reward_vip_days INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 用户成就表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_achievements (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      achievement_id TEXT NOT NULL,
      progress INTEGER DEFAULT 0,
      unlocked INTEGER DEFAULT 0,
      unlocked_at DATETIME,
      claimed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
      UNIQUE(user_id, achievement_id)
    )
  `);

  // 创建 user_achievements 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_user_achievements_user_id ON user_achievements(user_id)`);

  // ==================== 天劫系统 ====================

  // 天劫类型表
  db.run(`
    CREATE TABLE IF NOT EXISTS heaven_trial_types (
      id TEXT PRIMARY KEY,
      name VARCHAR(50) NOT NULL,
      description TEXT,
      type VARCHAR(20) NOT NULL,  -- thunder(雷劫), fire(火劫), water(水劫), wind(风劫), heart(心魔劫)
      difficulty VARCHAR(20) NOT NULL,  -- easy, normal, hard, nightmare
      realm_required INTEGER NOT NULL,  -- 需要达到的境界
      base_reward_copper INTEGER DEFAULT 0,
      base_reward_silver INTEGER DEFAULT 0,
      base_reward_qi INTEGER DEFAULT 0,
      required_exercise_minutes INTEGER DEFAULT 30,
      success_rate_base INTEGER DEFAULT 50,  -- 基础成功率 %
      danger_level INTEGER DEFAULT 1,  -- 危险等级 1-5
      is_special INTEGER DEFAULT 0,  -- 是否为特殊天劫
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 用户天劫记录表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_heaven_trials (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      trial_type_id TEXT NOT NULL,
      trial_name VARCHAR(50) NOT NULL,
      trial_type VARCHAR(20) NOT NULL,
      difficulty VARCHAR(20) NOT NULL,
      status VARCHAR(20) DEFAULT 'pending',  -- pending(待渡劫), in_progress(渡劫中), success(渡劫成功), failed(渡劫失败), skipped(跳过)
      current_round INTEGER DEFAULT 0,  -- 当前回合
      total_rounds INTEGER DEFAULT 3,  -- 总回合数
      current_hp INTEGER DEFAULT 100,  -- 当前生命值
      max_hp INTEGER DEFAULT 100,  -- 最大生命值
      current_power INTEGER DEFAULT 50,  -- 当前灵力
      defense_bonus INTEGER DEFAULT 0,  -- 防御加成
      attack_bonus INTEGER DEFAULT 0,  -- 攻击加成
      realm_before INTEGER DEFAULT 0,  -- 渡劫前境界
      realm_after INTEGER DEFAULT 0,  -- 渡劫后境界
      reward_copper INTEGER DEFAULT 0,
      reward_silver INTEGER DEFAULT 0,
      reward_qi INTEGER DEFAULT 0,
      started_at DATETIME,
      completed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (trial_type_id) REFERENCES heaven_trial_types(id)
    )
  `);

  // 创建 user_heaven_trials 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_heaven_trials_user_status ON user_heaven_trials(user_id, status)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_heaven_trials_trial_type ON user_heaven_trials(trial_type_id)`);

  // 天劫事件记录表（记录每次选择）
  db.run(`
    CREATE TABLE IF NOT EXISTS trial_event_logs (
      id TEXT PRIMARY KEY,
      trial_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      round_num INTEGER NOT NULL,
      event_type VARCHAR(30) NOT NULL,  -- challenge(挑战), defend(防御), use_item(使用道具), meditate(冥想), resist(抵抗)
      event_description TEXT,
      damage_taken INTEGER DEFAULT 0,  -- 受到的伤害
      damage_dealt INTEGER DEFAULT 0,  -- 造成的伤害
      power_change INTEGER DEFAULT 0,  -- 灵力变化
      hp_change INTEGER DEFAULT 0,  -- 生命变化
      is_critical INTEGER DEFAULT 0,
      result VARCHAR(20),  -- success, failed, partial
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (trial_id) REFERENCES user_heaven_trials(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 创建 trial_event_logs 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_trial_event_logs_trial_id ON trial_event_logs(trial_id)`);

  // 渡劫准备记录
  db.run(`
    CREATE TABLE IF NOT EXISTS trial_preparations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      trial_id TEXT,
      realm_target INTEGER NOT NULL,  -- 目标境界
      preparation_type VARCHAR(30) NOT NULL,  -- meditation(冥想), exercise(运动), pill(丹药), artifact(法宝)
      bonus_type VARCHAR(20),  -- attack, defense, hp, power
      bonus_value INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Token 黑名单表
  db.run(`
    CREATE TABLE IF NOT EXISTS token_blacklist (
      id TEXT PRIMARY KEY,
      token_jti VARCHAR(255) UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      revoked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_token_blacklist_jti ON token_blacklist(token_jti)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_token_blacklist_user ON token_blacklist(user_id)`);

  // 签到记录表
  db.run(`
    CREATE TABLE IF NOT EXISTS checkin_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      checkin_date DATE NOT NULL,
      copper_bonus INTEGER NOT NULL,
      streak_days INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_checkin_user_date ON checkin_records(user_id, checkin_date)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_checkin_user_streak ON checkin_records(user_id, streak_days)`);

  // 冥想记录表
  db.run(`
    CREATE TABLE IF NOT EXISTS meditation_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      qi_earned INTEGER NOT NULL,
      session_date DATE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_meditation_user ON meditation_records(user_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_meditation_date ON meditation_records(session_date)`);

  // 角色表
  db.run(`
    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      name VARCHAR(50) NOT NULL UNIQUE,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 权限表
  db.run(`
    CREATE TABLE IF NOT EXISTS permissions (
      id TEXT PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 角色权限关联表
  db.run(`
    CREATE TABLE IF NOT EXISTS role_permissions (
      role_id TEXT NOT NULL,
      permission_id TEXT NOT NULL,
      PRIMARY KEY (role_id, permission_id),
      FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
      FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
    )
  `);

  // 用户角色关联表
  db.run(`
    CREATE TABLE IF NOT EXISTS user_roles (
      user_id TEXT NOT NULL,
      role_id TEXT NOT NULL,
      PRIMARY KEY (user_id, role_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role_id)`);

  // ==================== 通知系统 ====================

  // 通知表
  db.run(`
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type VARCHAR(30) NOT NULL,
      title VARCHAR(200) NOT NULL,
      content TEXT,
      data TEXT,
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      read_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC)`);

  // ==================== 消息系统 ====================

  // 聊天会话表
  db.run(`
    CREATE TABLE IF NOT EXISTS chat_rooms (
      id TEXT PRIMARY KEY,
      type VARCHAR(20) NOT NULL DEFAULT 'private',
      name VARCHAR(100),
      sect_id TEXT,
      last_message TEXT,
      last_message_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sect_id) REFERENCES sects(id) ON DELETE CASCADE
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_chat_rooms_sect ON chat_rooms(sect_id)`);

  // 聊天会话成员表
  db.run(`
    CREATE TABLE IF NOT EXISTS chat_room_members (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      last_read_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (room_id) REFERENCES chat_rooms(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(room_id, user_id)
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_chat_room_members_user ON chat_room_members(user_id)`);

  // 消息表
  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      content TEXT NOT NULL,
      type VARCHAR(20) DEFAULT 'text',
      is_system INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (room_id) REFERENCES chat_rooms(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_messages_room_created ON messages(room_id, created_at DESC)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id)`);

  // 宗门公告表
  db.run(`
    CREATE TABLE IF NOT EXISTS sect_announcements (
      id TEXT PRIMARY KEY,
      sect_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      title VARCHAR(200) NOT NULL,
      content TEXT NOT NULL,
      pinned INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sect_id) REFERENCES sects(id) ON DELETE CASCADE,
      FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_sect_announcements_sect ON sect_announcements(sect_id, created_at DESC)`);

  saveDatabase();
}

// 初始化基础数据
export function initBaseData(): void {
  // 分别检查每个表是否需要初始化
  const skillsResult = db.exec('SELECT COUNT(*) as count FROM skills');
  const skillsCount = skillsResult[0]?.values[0]?.[0] as number || 0;
  
  const artifactsResult = db.exec('SELECT COUNT(*) as count FROM artifacts');
  const artifactsCount = artifactsResult[0]?.values[0]?.[0] as number || 0;
  
  const petsResult = db.exec('SELECT COUNT(*) as count FROM pets');
  const petsCount = petsResult[0]?.values[0]?.[0] as number || 0;
  
  const herbsResult = db.exec('SELECT COUNT(*) as count FROM herbs');
  const herbsCount = herbsResult[0]?.values[0]?.[0] as number || 0;

  // 插入初始功法（如果为空）
  if (skillsCount === 0) {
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

    for (const skill of skills) {
      db.run(
        'INSERT INTO skills (id, name, description, type, effect_type, effect_value, required_realm, price, price_currency, is_vip_only) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [skill.id, skill.name, skill.description, skill.type, skill.effect_type, skill.effect_value, skill.required_realm, skill.price, skill.price_currency, skill.is_vip_only]
      );
    }
  }

  // 插入初始丹药（如果为空）
  const pillsResult = db.exec('SELECT COUNT(*) as count FROM pills');
  const pillsCount = pillsResult[0]?.values[0]?.[0] as number || 0;
  
  if (pillsCount === 0) {
    const pills = [
    { id: 'pill-001', name: '聚气丹', description: '当日真气翻倍', effect_type: 'qi_double', effect_value: 2, duration_hours: 24, price: 300, price_currency: 'copper' },
    { id: 'pill-002', name: '破境丹', description: '突破任务难度降低20%', effect_type: 'breakthrough_ease', effect_value: 0.8, duration_hours: 24, price: 600, price_currency: 'copper' },
    { id: 'pill-003', name: '护心丹', description: '天劫惩罚减半', effect_type: 'tribulation_reduce', effect_value: 0.5, duration_hours: 24, price: 3, price_currency: 'silver' },
    { id: 'pill-004', name: '精力丹', description: '运动加成提升50%', effect_type: 'exercise_bonus', effect_value: 1.5, duration_hours: 24, price: 400, price_currency: 'copper' },
    { id: 'pill-005', name: '安神丹', description: '睡眠真气翻倍', effect_type: 'sleep_bonus', effect_value: 2, duration_hours: 24, price: 500, price_currency: 'copper' },
  ];

  for (const pill of pills) {
    db.run(
      'INSERT INTO pills (id, name, description, effect_type, effect_value, duration_hours, price, price_currency) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [pill.id, pill.name, pill.description, pill.effect_type, pill.effect_value, pill.duration_hours, pill.price, pill.price_currency]
    );
  }
  }  // 闭合 if (pillsCount === 0)

  // 插入初始法宝（如果为空）
  if (artifactsCount === 0) {
  const artifacts = [
    { id: 'artifact-001', name: '青锋剑', description: '基础飞剑，增加步数加成', rarity: 'common', type: 'weapon', effect_type: 'steps', effect_value: 0.1, required_realm: 0, price: 500, price_currency: 'copper' },
    { id: 'artifact-002', name: '碧玉镯', description: '灵玉手镯，增加修炼效率', rarity: 'common', type: 'accessory', effect_type: 'all', effect_value: 0.05, required_realm: 3, price: 800, price_currency: 'copper' },
    { id: 'artifact-003', name: '离火扇', description: '蕴含离火之力的宝扇，增加运动加成', rarity: 'rare', type: 'weapon', effect_type: 'exercise', effect_value: 0.2, required_realm: 7, price: 2, price_currency: 'silver' },
    { id: 'artifact-004', name: '玄冰甲', description: '万年玄冰所制护甲，减少天劫伤害', rarity: 'rare', type: 'accessory', effect_type: 'tribulation_reduce', effect_value: 0.3, required_realm: 10, price: 5, price_currency: 'silver' },
    { id: 'artifact-005', name: '太极图', description: '无上至宝，综合加成大幅提升', rarity: 'legendary', type: 'accessory', effect_type: 'all', effect_value: 0.2, required_realm: 13, price: 1, price_currency: 'gold' },
    { id: 'artifact-006', name: '捆仙绳', description: '仙家绳索，步数加成翻倍', rarity: 'epic', type: 'accessory', effect_type: 'steps', effect_value: 0.3, required_realm: 10, price: 8, price_currency: 'silver' },
  ];

  for (const artifact of artifacts) {
    db.run(
      'INSERT INTO artifacts (id, name, description, rarity, type, effect_type, effect_value, required_realm, price, price_currency) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [artifact.id, artifact.name, artifact.description, artifact.rarity, artifact.type, artifact.effect_type, artifact.effect_value, artifact.required_realm, artifact.price, artifact.price_currency]
    );
  }

  // 插入初始灵宠
  const pets = [
    { id: 'pet-001', name: '灵兔', description: '温柔的灵宠，增加步数获取', rarity: 'common', type: 'beast', effect_type: 'steps', effect_value: 0.1, required_realm: 0, price: 300, price_currency: 'copper' },
    { id: 'pet-002', name: '青鸟', description: '灵动的飞鸟，增加运动加成', rarity: 'common', type: 'bird', effect_type: 'exercise', effect_value: 0.1, required_realm: 0, price: 300, price_currency: 'copper' },
    { id: 'pet-003', name: '灵狐', description: '聪慧的狐狸，综合加成', rarity: 'rare', type: 'beast', effect_type: 'all', effect_value: 0.08, required_realm: 5, price: 1000, price_currency: 'copper' },
    { id: 'pet-004', name: '白鹤', description: '仙风道骨的白鹤，睡眠加成', rarity: 'rare', type: 'bird', effect_type: 'sleep', effect_value: 0.3, required_realm: 7, price: 2, price_currency: 'silver' },
    { id: 'pet-005', name: '青龙', description: '神兽青龙，全方位大幅加成', rarity: 'legendary', type: 'beast', effect_type: 'all', effect_value: 0.2, required_realm: 13, price: 2, price_currency: 'gold' },
    { id: 'pet-006', name: '九尾灵狐', description: '千年灵狐，突破成功率提升', rarity: 'epic', type: 'beast', effect_type: 'breakthrough_ease', effect_value: 0.2, required_realm: 10, price: 10, price_currency: 'silver' },
  ];

  for (const pet of pets) {
    db.run(
      'INSERT INTO pets (id, name, description, rarity, type, effect_type, effect_value, required_realm, price, price_currency) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [pet.id, pet.name, pet.description, pet.rarity, pet.type, pet.effect_type, pet.effect_value, pet.required_realm, pet.price, pet.price_currency]
    );
  }

  // 插入初始药材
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

  for (const herb of herbs) {
    db.run(
      'INSERT INTO herbs (id, name, description, rarity, type, effect_type, effect_value, required_realm, price, price_currency) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [herb.id, herb.name, herb.description, herb.rarity, herb.type, herb.effect_type, herb.effect_value, herb.required_realm, herb.price, herb.price_currency]
    );
  }
  }  // 闭合 if (artifactsCount === 0)

  // 插入初始任务
  const tasksResult = db.exec('SELECT COUNT(*) as count FROM tasks');
  const tasksCount = tasksResult[0]?.values[0]?.[0] as number || 0;
  
  if (tasksCount === 0) {
    const tasks = [
      // === 每日任务 · 凡级 ===
      { id: 'task-d001', name: '散步悟道', description: '今日步数达到1000步', type: 'daily_steps', category: 'daily', target_value: 1000, reward_copper: 30, reward_silver: 0, reward_gold: 0, reward_qi: 20, reward_stones: 0, required_realm: 0 },
      { id: 'task-d002', name: '吐纳养息', description: '今日睡眠达到7小时', type: 'daily_sleep', category: 'daily', target_value: 7, reward_copper: 40, reward_silver: 0, reward_gold: 0, reward_qi: 30, reward_stones: 0, required_realm: 0 },
      { id: 'task-d003', name: '活动筋骨', description: '今日运动15分钟以上', type: 'daily_exercise', category: 'daily', target_value: 15, reward_copper: 40, reward_silver: 0, reward_gold: 0, reward_qi: 30, reward_stones: 0, required_realm: 0 },
      { id: 'task-d004', name: '每日签到', description: '完成每日签到', type: 'daily_checkin', category: 'daily', target_value: 1, reward_copper: 30, reward_silver: 0, reward_gold: 0, reward_qi: 10, reward_stones: 0, required_realm: 0 },
      // === 每日任务 · 灵级 ===
      { id: 'task-d005', name: '闲庭信步', description: '今日步数达到5000步', type: 'daily_steps', category: 'daily', target_value: 5000, reward_copper: 100, reward_silver: 0, reward_gold: 0, reward_qi: 80, reward_stones: 0, required_realm: 0 },
      { id: 'task-d006', name: '安神入定', description: '今日睡眠达到8小时', type: 'daily_sleep', category: 'daily', target_value: 8, reward_copper: 80, reward_silver: 1, reward_gold: 0, reward_qi: 80, reward_stones: 0, required_realm: 0 },
      { id: 'task-d007', name: '苦修不辍', description: '今日运动30分钟以上', type: 'daily_exercise', category: 'daily', target_value: 30, reward_copper: 100, reward_silver: 1, reward_gold: 0, reward_qi: 100, reward_stones: 0, required_realm: 0 },
      { id: 'task-d008', name: '采购灵材', description: '在商城购买任意物品', type: 'daily_buy', category: 'daily', target_value: 1, reward_copper: 50, reward_silver: 0, reward_gold: 0, reward_qi: 50, reward_stones: 0, required_realm: 0 },
      // === 每日任务 · 仙级 ===
      { id: 'task-d009', name: '日行千里', description: '今日步数达到10000步', type: 'daily_steps', category: 'daily', target_value: 10000, reward_copper: 200, reward_silver: 2, reward_gold: 0, reward_qi: 200, reward_stones: 0, required_realm: 1 },
      { id: 'task-d010', name: '勇闯天劫', description: '成功完成一次天劫', type: 'daily_trial', category: 'daily', target_value: 1, reward_copper: 150, reward_silver: 1, reward_gold: 0, reward_qi: 150, reward_stones: 0, required_realm: 3 },
      // === 每周任务 ===
      { id: 'task-w001', name: '周行万里', description: '本周累计步数达到50000步', type: 'weekly_steps', category: 'weekly', target_value: 50000, reward_copper: 300, reward_silver: 3, reward_gold: 0, reward_qi: 2000, reward_stones: 0, required_realm: 0 },
      { id: 'task-w002', name: '勤修不倦', description: '本周运动5天以上', type: 'weekly_exercise_days', category: 'weekly', target_value: 5, reward_copper: 200, reward_silver: 2, reward_gold: 0, reward_qi: 1500, reward_stones: 0, required_realm: 0 },
      { id: 'task-w003', name: '道心通明', description: '本周睡眠达标5天以上(7h+)', type: 'weekly_sleep_days', category: 'weekly', target_value: 5, reward_copper: 200, reward_silver: 1, reward_gold: 0, reward_qi: 1000, reward_stones: 0, required_realm: 0 },
      { id: 'task-w004', name: '历劫修真', description: '本周成功渡劫3次', type: 'weekly_trials', category: 'weekly', target_value: 3, reward_copper: 300, reward_silver: 5, reward_gold: 0, reward_qi: 3000, reward_stones: 0, required_realm: 3 },
      { id: 'task-w005', name: '签到修行', description: '本周签到5天以上', type: 'weekly_checkin', category: 'weekly', target_value: 5, reward_copper: 200, reward_silver: 1, reward_gold: 0, reward_qi: 1000, reward_stones: 0, required_realm: 0 },
      // === 每月任务 ===
      { id: 'task-m001', name: '月度苦修', description: '本月累计步数达到200000步', type: 'monthly_steps', category: 'monthly', target_value: 200000, reward_copper: 500, reward_silver: 5, reward_gold: 0, reward_qi: 5000, reward_stones: 0, required_realm: 0 },
      { id: 'task-m002', name: '持之以恒', description: '本月运动20天以上', type: 'monthly_exercise_days', category: 'monthly', target_value: 20, reward_copper: 500, reward_silver: 3, reward_gold: 0, reward_qi: 3000, reward_stones: 0, required_realm: 0 },
      { id: 'task-m003', name: '月度签到', description: '本月签到20天以上', type: 'monthly_checkin', category: 'monthly', target_value: 20, reward_copper: 300, reward_silver: 2, reward_gold: 0, reward_qi: 2000, reward_stones: 0, required_realm: 0 },
      { id: 'task-m004', name: '天劫洗礼', description: '本月成功渡劫10次', type: 'monthly_trials', category: 'monthly', target_value: 10, reward_copper: 0, reward_silver: 10, reward_gold: 0, reward_qi: 8000, reward_stones: 0, required_realm: 5 },
      { id: 'task-m005', name: '破境飞升', description: '本月完成一次境界突破', type: 'monthly_breakthrough', category: 'monthly', target_value: 1, reward_copper: 0, reward_silver: 0, reward_gold: 1, reward_qi: 10000, reward_stones: 0, required_realm: 7 },
    ];

    for (const task of tasks) {
      db.run(
        'INSERT INTO tasks (id, name, description, type, category, target_value, reward_copper, reward_silver, reward_gold, reward_qi, reward_stones, required_realm) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [task.id, task.name, task.description, task.type, task.category, task.target_value, task.reward_copper, task.reward_silver, task.reward_gold, task.reward_qi, task.reward_stones, task.required_realm]
      );
    }
  }

  // 插入初始成就
  const achievementsResult = db.exec('SELECT COUNT(*) as count FROM achievements');
  const achievementsCount = achievementsResult[0]?.values[0]?.[0] as number || 0;
  
  if (achievementsCount === 0) {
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

    for (const ach of achievements) {
      db.run(
        'INSERT INTO achievements (id, name, description, icon, target_type, target_value, reward_copper, reward_silver, reward_gold, reward_qi, reward_stones, reward_vip_days) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [ach.id, ach.name, ach.description, ach.icon, ach.target_type, ach.target_value, ach.reward_copper, ach.reward_silver, ach.reward_gold, ach.reward_qi, ach.reward_stones, ach.reward_vip_days]
      );
    }
  }

  saveDatabase();
  console.log('✅ Base data initialized successfully');
}

// 获取数据库实例
export function getDb(): SqlJsDatabase {
  return db;
}

// 事务支持类型
export type TransactionCallback<T> = (tx: TransactionWrapper) => Promise<T>;
export type SyncTransactionCallback<T> = (tx: TransactionWrapper) => T;

export interface TransactionWrapper {
  run(sql: string, params?: any[]): void;
  get(sql: string, params?: any[]): any;
  all(sql: string, params?: any[]): any[];
}

// 异步事务封装（用于 async 函数）
export async function withTransaction<T>(callback: TransactionCallback<T>): Promise<T> {
  const tx: TransactionWrapper = {
    run: (sql: string, params?: any[]) => {
      db.run(sql, params);
    },
    get: (sql: string, params?: any[]) => {
      const stmt = db.prepare(sql);
      if (params) stmt.bind(params);
      if (stmt.step()) {
        const row = stmt.getAsObject();
        stmt.free();
        return row;
      }
      stmt.free();
      return null;
    },
    all: (sql: string, params?: any[]) => {
      const stmt = db.prepare(sql);
      if (params) stmt.bind(params);
      const results: any[] = [];
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      stmt.free();
      return results;
    },
  };

  db.run('BEGIN TRANSACTION');
  try {
    const result = await callback(tx);
    db.run('COMMIT');
    saveDatabase();
    return result;
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

// 同步事务封装（用于同步函数）
export function withTransactionSync<T>(callback: SyncTransactionCallback<T>): T {
  let inTransaction = false;
  const tx: TransactionWrapper = {
    run: (sql: string, params?: any[]) => {
      db.run(sql, params);
    },
    get: (sql: string, params?: any[]) => {
      const stmt = db.prepare(sql);
      if (params) stmt.bind(params);
      if (stmt.step()) {
        const row = stmt.getAsObject();
        stmt.free();
        return row;
      }
      stmt.free();
      return null;
    },
    all: (sql: string, params?: any[]) => {
      const stmt = db.prepare(sql);
      if (params) stmt.bind(params);
      const results: any[] = [];
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      stmt.free();
      return results;
    },
  };

  try {
    db.run('BEGIN TRANSACTION');
    inTransaction = true;
    const result = callback(tx);
    db.run('COMMIT');
    inTransaction = false;
    saveDatabase();
    return result;
  } catch (error) {
    if (inTransaction) {
      try {
        db.run('ROLLBACK');
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }
    throw error;
  }
}

// 导出数据库实例（兼容旧代码）
export default {
  run: (sql: string, params: any[] = []): { changes: number; lastInsertRowId: number } => {
    db.run(sql, params);
    const changes = db.getRowsModified();
    debouncedSaveDatabase();
    maybeBackup();
    return { changes, lastInsertRowId: 0 };
  },
  get: (sql: string, params: any[] = []): any => {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    if (stmt.step()) {
      const row = stmt.getAsObject();
      stmt.free();
      return row;
    }
    stmt.free();
    return null;
  },
  all: (sql: string, params: any[] = []): any[] => {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const results: any[] = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  },
  exec: (sql: string): void => {
    db.exec(sql);
    debouncedSaveDatabase();
    maybeBackup();
  },
  prepare: (sql: string): any => {
    const stmt = db.prepare(sql);
    let freed = false;
    const checkFreed = () => { if (freed) throw new Error('Statement already freed'); };
    return {
      run: (...params: any[]): { changes: number } => {
        checkFreed();
        stmt.bind(params);
        stmt.step();
        const changes = db.getRowsModified();
        freed = true;
        stmt.free();
        debouncedSaveDatabase();
        maybeBackup();
        return { changes };
      },
      get: (...params: any[]): any => {
        checkFreed();
        stmt.bind(params);
        if (stmt.step()) {
          const row = stmt.getAsObject();
          freed = true;
          stmt.free();
          return row;
        }
        freed = true;
        stmt.free();
        return null;
      },
      all: (...params: any[]): any[] => {
        checkFreed();
        stmt.bind(params);
        const results: any[] = [];
        while (stmt.step()) {
          results.push(stmt.getAsObject());
        }
        freed = true;
        stmt.free();
        return results;
      },
      step: () => { checkFreed(); return stmt.step(); },
      getAsObject: () => { checkFreed(); return stmt.getAsObject(); },
      bind: (...params: any[]) => { checkFreed(); stmt.bind(params); },
      free: () => { if (!freed) { freed = true; stmt.free(); } },
    };
  },
};
