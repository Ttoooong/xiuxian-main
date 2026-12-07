import db from './database';
import crypto from 'crypto';

/**
 * 数据库迁移（MySQL 版）
 *
 * Schema 由 migrations/001_schema.sql 完整初始化。
 * Migration 5 加载 migrations/002_social_layer.sql（社交层表）。
 */

export interface Migration {
  version: number;
  name: string;
  up: () => Promise<void>;
  down?: () => Promise<void>;
}

const migrations: Migration[] = [
  {
    version: 1,
    name: 'add_claimed_at_to_user_achievements',
    up: async () => {
      // PG schema 已包含此列，无需操作
    },
    down: async () => {
      console.log('Migration 1 rollback: no-op');
    },
  },
  {
    version: 2,
    name: 'add_copper_silver_gold_currency',
    up: async () => {
      // PG schema 已包含所有列，无需操作
    },
    down: async () => {
      console.log('Migration 2 rollback: no-op');
    },
  },
  {
    version: 3,
    name: 'add_monthly_tasks_and_rich_task_system',
    up: async () => {
      // tasks 表已由 initBaseData() 填充
    },
    down: async () => {
      console.log('Migration 3 rollback: no-op');
    },
  },
  {
    version: 4,
    name: 'add_quantity_to_orders',
    up: async () => {
      // orders 表已包含 quantity 列
    },
    down: async () => {
      console.log('Migration 4 rollback: no-op');
    },
  },
  {
    version: 5,
    name: 'social_layer_schema',
    up: async () => {
      const fs = await import('fs');
      const path = await import('path');
      const sqlPath = path.join(__dirname, '../../migrations/002_social_layer.sql');
      if (fs.existsSync(sqlPath)) {
        const sql = stripSqlComments(fs.readFileSync(sqlPath, 'utf8'));
        await execSqlBatch(sql);
      }
    },
    down: async () => {
      console.log('Migration 5 rollback: no-op');
    },
  },
  {
    version: 6,
    name: 'seed_gift_catalog',
    up: async () => {
      // 初始化礼物目录
      const gifts = [
        { id: 'gift-flower', name: '灵花', description: '一束灵花，聊表心意', icon: '🌸', copper_cost: 100, intimacy_bonus: 1 },
        { id: 'gift-pill', name: '聚气丹', description: '赠予好友的修炼小礼', icon: '💊', copper_cost: 300, intimacy_bonus: 3 },
        { id: 'gift-sword', name: '飞剑', description: '传家飞剑，友谊之证', icon: '⚔️', copper_cost: 1000, intimacy_bonus: 10 },
        { id: 'gift-orb', name: '灵珠', description: '珍贵灵珠，见证缘分', icon: '🔮', copper_cost: 5000, intimacy_bonus: 50 },
      ];
      for (const g of gifts) {
        await db.run(
          `INSERT INTO gift_catalog (id, name, description, icon, copper_cost, intimacy_bonus, is_active)
           VALUES (?, ?, ?, ?, ?, ?, 1)
           ON DUPLICATE KEY UPDATE id = id`,
          [g.id, g.name, g.description, g.icon, g.copper_cost, g.intimacy_bonus]
        );
      }
    },
    down: async () => {
      console.log('Migration 6 rollback: no-op');
    },
  },
  {
    version: 7,
    name: 'payment_sms_push_audit_tables',
    up: async () => {
      // 优惠券表
      await db.exec(`
        CREATE TABLE IF NOT EXISTS coupons (
          id VARCHAR(36) PRIMARY KEY,
          code VARCHAR(50) UNIQUE NOT NULL,
          type VARCHAR(30) NOT NULL COMMENT 'fixed_discount|percent_discount|amount_off|vip_discount',
          value INT NOT NULL COMMENT '折扣值（分或百分比）',
          min_amount INT DEFAULT 0 COMMENT '最低使用金额（分）',
          max_uses INT DEFAULT 0 COMMENT '总发放量，0=不限',
          used_count INT DEFAULT 0,
          start_at DATETIME NULL,
          end_at DATETIME NULL,
          is_active TINYINT DEFAULT 1,
          created_at DATETIME NOT NULL
        )
      `);
      // 用户优惠券关联表
      await db.exec(`
        CREATE TABLE IF NOT EXISTS user_coupons (
          id VARCHAR(36) PRIMARY KEY,
          user_id VARCHAR(36) NOT NULL,
          coupon_id VARCHAR(36) NOT NULL,
          used_at DATETIME NULL,
          order_id VARCHAR(36) NULL,
          created_at DATETIME NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id)
        )
      `);
      // 营销活动表
      await db.exec(`
        CREATE TABLE IF NOT EXISTS promotions (
          id VARCHAR(36) PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          description TEXT,
          type VARCHAR(30) NOT NULL COMMENT 'vip_discount|first_purchase|holiday',
          discount_percent INT NOT NULL,
          start_at DATETIME NOT NULL,
          end_at DATETIME NOT NULL,
          is_active TINYINT DEFAULT 1,
          created_at DATETIME NOT NULL
        )
      `);
      // 发票表
      await db.exec(`
        CREATE TABLE IF NOT EXISTS invoices (
          id VARCHAR(36) PRIMARY KEY,
          user_id VARCHAR(36) NOT NULL,
          order_id VARCHAR(36) NOT NULL,
          amount INT NOT NULL COMMENT '整数分',
          tax_number VARCHAR(50) NOT NULL,
          company_name VARCHAR(200) NOT NULL,
          email VARCHAR(100) NOT NULL,
          status VARCHAR(20) DEFAULT 'pending' COMMENT 'pending|issued|failed',
          invoice_url VARCHAR(500) NULL,
          created_at DATETIME NOT NULL,
          issued_at DATETIME NULL,
          FOREIGN KEY (user_id) REFERENCES users(id),
          UNIQUE KEY uk_invoice_order (order_id)
        )
      `);
      // 审计日志表（003_audit_logs.sql 已定义该表，此处保持结构一致）
      await db.exec(`
        CREATE TABLE IF NOT EXISTS audit_logs (
          id VARCHAR(36) PRIMARY KEY,
          actor_id VARCHAR(36) NOT NULL,
          action VARCHAR(50) NOT NULL COMMENT '操作类型',
          target_type VARCHAR(30) NOT NULL COMMENT '操作对象类型',
          target_id VARCHAR(36) NOT NULL COMMENT '操作对象ID',
          metadata JSON COMMENT '额外信息',
          created_at DATETIME NOT NULL,
          INDEX idx_audit_actor (actor_id, created_at DESC),
          INDEX idx_audit_action (action, created_at DESC),
          INDEX idx_audit_target (target_type, target_id),
          INDEX idx_audit_created (created_at DESC)
        )
      `);
      // 风控事件表
      await db.exec(`
        CREATE TABLE IF NOT EXISTS risk_events (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          event_key VARCHAR(100) NOT NULL COMMENT '用户/设备/IP标识',
          event_type VARCHAR(50) NOT NULL,
          created_at DATETIME NOT NULL,
          INDEX idx_risk_key (event_key, event_type, created_at)
        )
      `);
      // 风控锁定表
      await db.exec(`
        CREATE TABLE IF NOT EXISTS risk_blocks (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          blocked_key VARCHAR(100) NOT NULL,
          rule_name VARCHAR(50) NOT NULL,
          expires_at DATETIME NOT NULL,
          created_at DATETIME NOT NULL,
          INDEX idx_risk_block (blocked_key, expires_at)
        )
      `);
      // 短信日志表
      await db.exec(`
        CREATE TABLE IF NOT EXISTS sms_logs (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          phone VARCHAR(20) NOT NULL COMMENT '脱敏存储',
          template_id VARCHAR(50) NULL,
          provider VARCHAR(30) NOT NULL,
          status VARCHAR(20) NOT NULL COMMENT 'success|failed',
          cost_ms INT DEFAULT 0,
          error_msg VARCHAR(200) NULL,
          created_at DATETIME NOT NULL,
          INDEX idx_sms_phone (phone),
          INDEX idx_sms_created (created_at)
        )
      `);
      // 设备注册表
      await db.exec(`
        CREATE TABLE IF NOT EXISTS device_tokens (
          id VARCHAR(36) PRIMARY KEY,
          user_id VARCHAR(36) NOT NULL,
          platform VARCHAR(20) NOT NULL COMMENT 'ios|android|web',
          device_token VARCHAR(500) NOT NULL,
          is_active TINYINT DEFAULT 1,
          push_enabled TINYINT DEFAULT 1,
          created_at DATETIME NOT NULL,
          updated_at DATETIME NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id),
          UNIQUE KEY uk_device_token (device_token)
        )
      `);
      // 推送日志表
      await db.exec(`
        CREATE TABLE IF NOT EXISTS push_logs (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          user_id VARCHAR(36) NOT NULL,
          device_token_id VARCHAR(36) NULL,
          title VARCHAR(200) NOT NULL,
          body TEXT,
          category VARCHAR(30) COMMENT 'notification|marketing|system',
          provider VARCHAR(20) NOT NULL,
          status VARCHAR(20) NOT NULL,
          error_msg VARCHAR(200) NULL,
          created_at DATETIME NOT NULL,
          INDEX idx_push_user (user_id),
          INDEX idx_push_created (created_at)
        )
      `);
      // 分析埋点事件表
      await db.exec(`
        CREATE TABLE IF NOT EXISTS analytics_events (
          id VARCHAR(36) PRIMARY KEY,
          user_id VARCHAR(36) NOT NULL,
          event VARCHAR(50) NOT NULL,
          params JSON,
          created_at DATETIME NOT NULL,
          INDEX idx_ae_user (user_id),
          INDEX idx_ae_event (event),
          INDEX idx_ae_created (created_at)
        )
      `);
    },
    down: async () => {
      const tables = ['analytics_events', 'push_logs', 'device_tokens', 'sms_logs', 'risk_blocks', 'risk_events', 'audit_logs', 'invoices', 'promotions', 'user_coupons', 'coupons'];
      for (const t of tables) {
        await db.exec(`DROP TABLE IF EXISTS ${t}`);
      }
    },
  },
  {
    version: 8,
    name: 'archive_messages_schema',
    up: async () => {
      const fs = await import('fs');
      const path = await import('path');
      const sqlPath = path.join(__dirname, '../../migrations/004_archive_messages.sql');
      if (fs.existsSync(sqlPath)) {
        const sql = stripSqlComments(fs.readFileSync(sqlPath, 'utf8'));
        await execSqlBatch(sql);
      }
    },
    down: async () => {
      console.log('Migration 8 rollback: drop messages_archive');
      await db.exec('DROP TABLE IF EXISTS messages_archive');
    },
  },
  {
    version: 9,
    name: 'add_last_modified_at_to_messages',
    up: async () => {
      // MySQL 8.0 不支持 ADD COLUMN IF NOT EXISTS — 幂等靠 execSqlBatch 吞 Duplicate column 错误
      try {
        await db.exec(`ALTER TABLE messages ADD COLUMN last_modified_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`);
      } catch (err: any) {
        const msg = err?.message || '';
        if (msg.includes('Duplicate') || msg.includes('already exists')) {
          // 幂等：列已存在
        } else {
          throw err;
        }
      }
      try {
        await db.exec(`CREATE INDEX idx_messages_last_modified ON messages(last_modified_at)`);
      } catch (err: any) {
        const msg = err?.message || '';
        if (msg.includes('Duplicate') || msg.includes('already exists')) {
          // 幂等：索引已存在
        } else {
          throw err;
        }
      }
    },
    down: async () => {
      console.log('Migration 9 rollback: drop last_modified_at');
      try {
        await db.exec(`ALTER TABLE messages DROP INDEX idx_messages_last_modified`);
      } catch { /* ignore */ }
      try {
        await db.exec(`ALTER TABLE messages DROP COLUMN last_modified_at`);
      } catch { /* ignore */ }
    },
  },
  {
    version: 10,
    name: 'login_attempts_lockout',
    up: async () => {
      // 登录失败计数与锁定表（T1.1 账号 5 次锁定）
      // identifier = 登录标识（手机号），全局唯一一行，累计失败次数
      await db.exec(`
        CREATE TABLE IF NOT EXISTS login_attempts (
          identifier VARCHAR(64) PRIMARY KEY COMMENT '登录标识（手机号）',
          failed_count INT NOT NULL DEFAULT 0,
          first_failed_at DATETIME NULL COMMENT '当前失败窗口的首次失败时间',
          last_failed_at DATETIME NULL,
          locked_until DATETIME NULL COMMENT '锁定到期时间，NULL=未锁定',
          updated_at DATETIME NOT NULL,
          INDEX idx_login_attempts_locked (locked_until)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
    },
    down: async () => {
      await db.exec('DROP TABLE IF EXISTS login_attempts');
    },
  },
  {
    version: 11,
    name: 'encrypt_user_pii_blind_index',
    up: async () => {
      // T1.3：为 users.phone / users.email 增加盲索引列，并把明文改为密文存储
      const { encrypt, blindIndex, isEncryptionEnabled } = await import('../utils/field-crypto');

      // 1) 增加盲索引列（幂等）
      for (const col of ['phone_hash', 'email_hash']) {
        try {
          await db.exec(`ALTER TABLE users ADD COLUMN ${col} VARCHAR(64) NULL`);
        } catch (err: any) {
          if (!/Duplicate|already exists/i.test(err?.message || '')) throw err;
        }
      }

      // 2) 回填：对存量明文行计算盲索引 + 加密
      const rows = (await db.all('SELECT id, phone, email FROM users')) as { id: string; phone: string | null; email: string | null }[];
      for (const row of rows) {
        const phoneHash = blindIndex(row.phone);
        const emailHash = blindIndex(row.email);
        const encPhone = isEncryptionEnabled() ? encrypt(row.phone) : row.phone;
        const encEmail = isEncryptionEnabled() ? encrypt(row.email) : row.email;
        await db.run(
          'UPDATE users SET phone = ?, email = ?, phone_hash = ?, email_hash = ? WHERE id = ?',
          [encPhone, encEmail, phoneHash, emailHash, row.id]
        );
      }

      // 3) 唯一约束迁移到盲索引列；旧的明文唯一索引删除（密文不再保证唯一）
      try {
        await db.exec('CREATE UNIQUE INDEX uk_users_phone_hash ON users(phone_hash)');
      } catch (err: any) {
        if (!/Duplicate|already exists/i.test(err?.message || '')) throw err;
      }
      try {
        await db.exec('CREATE UNIQUE INDEX uk_users_email_hash ON users(email_hash)');
      } catch (err: any) {
        if (!/Duplicate|already exists/i.test(err?.message || '')) throw err;
      }
      // 删除旧的明文唯一索引（MySQL 内联 UNIQUE 自动命名为 phone / email）
      for (const idx of ['phone', 'email']) {
        try {
          await db.exec(`ALTER TABLE users DROP INDEX ${idx}`);
        } catch (err: any) {
          // 索引不存在（如已被删或命名不同）时忽略
          console.log(`[migration 11] drop index ${idx} skipped: ${err?.message?.slice(0, 120)}`);
        }
      }
    },
    down: async () => {
      for (const idx of ['uk_users_phone_hash', 'uk_users_email_hash']) {
        try { await db.exec(`ALTER TABLE users DROP INDEX ${idx}`); } catch { /* ignore */ }
      }
      for (const col of ['phone_hash', 'email_hash']) {
        try { await db.exec(`ALTER TABLE users DROP COLUMN ${col}`); } catch { /* ignore */ }
      }
    },
  },
  {
    version: 12,
    name: 'sect_join_requests',
    up: async () => {
      const fs = await import('fs');
      const path = await import('path');
      const sqlPath = path.join(__dirname, '../../migrations/005_sect_join_requests.sql');
      if (!fs.existsSync(sqlPath)) {
        console.warn('[migration 12] 005_sect_join_requests.sql not found, skipping');
        return;
      }
      const sql = fs.readFileSync(sqlPath, 'utf8');
      // 复用与 001/004 相同的幂等执行器（吞 Duplicate/already exists）
      for (const stmt of sql
        .split(/;\s*\n/)
        .map(s => s.trim())
        .filter(s => s.length > 0)) {
        try {
          await db.exec(stmt + ';');
        } catch (err: any) {
          const msg = err?.message || '';
          if (
            msg.includes('already exists') ||
            msg.includes('Duplicate') ||
            msg.includes('duplicate key') ||
            msg.includes('Duplicate key name')
          ) {
            continue;
          }
          throw err;
        }
      }
    },
    down: async () => {
      try { await db.exec('DROP TABLE IF EXISTS sect_join_requests'); } catch { /* ignore */ }
    },
  },
  {
    version: 13,
    name: 'add_marketing_push_to_user_settings',
    up: async () => {
      // T5.5：营销推送开关（默认开启，用户可在设置页关闭）
      // MySQL 8.0 无 ADD COLUMN IF NOT EXISTS，幂等靠吞 Duplicate column 错误
      try {
        await db.exec(`ALTER TABLE user_settings ADD COLUMN marketing_push INT DEFAULT 1`);
      } catch (err: any) {
        if (!/Duplicate|already exists/i.test(err?.message || '')) throw err;
      }
    },
    down: async () => {
      try { await db.exec('ALTER TABLE user_settings DROP COLUMN marketing_push'); } catch { /* ignore */ }
    },
  },
  {
    version: 14,
    name: 'wuxing_content_layer',
    up: async () => {
      // 武侠内容层 + 境界体系 + 放置内核的表（只新建表，不改既有表，天然幂等）
      const fs = await import('fs');
      const path = await import('path');
      const sqlPath = path.join(__dirname, '../../migrations/006_wuxing_content.sql');
      if (!fs.existsSync(sqlPath)) {
        console.warn('[migration 14] 006_wuxing_content.sql not found, skipping');
        return;
      }
      const sql = stripSqlComments(fs.readFileSync(sqlPath, 'utf8'));
      await execSqlBatch(sql);
    },
    down: async () => {
      console.log('Migration 14 rollback: no-op (仅新建表)');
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

export async function runMigrations(): Promise<void> {
  // 第 1 步：加载 MySQL schema DDL（幂等）
  await initSchema();

  // 确保 schema_migrations 表存在（001_schema.sql 已建，但若直接升级也安全）
  await db.run(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id VARCHAR(36) PRIMARY KEY,
      version INTEGER UNIQUE NOT NULL,
      name VARCHAR(100) NOT NULL,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const appliedRows = (await db.all(
    'SELECT version FROM schema_migrations ORDER BY version'
  )) as { version: number }[];

  const appliedVersions = new Set<number>(appliedRows.map((r) => r.version));

  for (const migration of migrations) {
    if (!appliedVersions.has(migration.version)) {
      console.log(`Running migration ${migration.version}: ${migration.name}`);
      await migration.up();
      await db.run(
        'INSERT INTO schema_migrations (id, version, name) VALUES (?, ?, ?)',
        [crypto.randomUUID(), migration.version, migration.name]
      );
    }
  }
}

/**
 * 去除 SQL 注释，保留语句结构
 * - 单行注释：-- ...
 * - 多行注释：/* ... *​/
 * 注意：只移除整行的注释；保留语句内嵌入的字符串字面量原样（不会误删）
 */
function stripSqlComments(sql: string): string {
  let s = sql.replace(/\/\*[\s\S]*?\*\//g, '');
  s = s.replace(/^\s*--[^\n]*\n/gm, '\n');
  return s;
}

/**
 * 把 SQL 文本拆成单独的语句（按 ;\n 分割）
 * 用空行/注释行过滤掉无效片段
 */
function splitSqlStatements(sql: string): string[] {
  return sql
    .split(/;\s*\n/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

/**
 * 执行一段 SQL（多条语句），对幂等错误（已存在/重复键名）静默忽略
 * 其他错误抛出
 */
async function execSqlBatch(sql: string): Promise<void> {
  const statements = splitSqlStatements(sql);
  for (const stmt of statements) {
    try {
      await db.exec(stmt + ';');
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.includes('already exists') ||
          msg.includes('Duplicate') ||
          msg.includes('duplicate key') ||
          msg.includes('Duplicate key name')) {
        // 幂等错误：表/索引已存在，忽略
        continue;
      }
      console.error('[schema] statement error:', msg.slice(0, 200));
      console.error('[schema] stmt:', stmt.slice(0, 200));
      throw err;
    }
  }
}

/**
 * 加载 MySQL schema DDL（幂等）
 * 在数据库初始化时调用，确保所有表存在
 */
export async function initSchema(): Promise<void> {
  const fs = await import('fs');
  const path = await import('path');
  const schemaPath = path.join(__dirname, '../../migrations/001_schema.sql');
  if (fs.existsSync(schemaPath)) {
    const sql = stripSqlComments(fs.readFileSync(schemaPath, 'utf8'));
    await execSqlBatch(sql);
    console.log('✅ Schema initialized from 001_schema.sql');
  }
}

export async function getCurrentVersion(): Promise<number> {
  const row = (await db.get(
    'SELECT MAX(version) as version FROM schema_migrations'
  )) as { version: number | null } | undefined;
  return row?.version || 0;
}