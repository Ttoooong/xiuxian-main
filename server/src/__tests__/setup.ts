// 测试环境配置
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

// 设置测试环境变量（必须在 helpers/database 被 require 之前完成；该文件会加载 config 单例）
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-testing-only';
process.env.JWT_EXPIRES_IN = '1h';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
// T1.2：HMAC 签名测试密钥（≥32 字节确定性字符串，便于跨进程复现）
process.env.HMAC_SECRET = process.env.HMAC_SECRET || 'test-hmac-secret-for-unit-tests-1234567890';
// T1.3：字段加密测试密钥（32 字节 base64；random 保证每个测试运行隔离，但同进程内稳定）
process.env.FIELD_ENCRYPTION_KEY = process.env.FIELD_ENCRYPTION_KEY || crypto.randomBytes(32).toString('base64');
// 登录失败锁定阈值：测试用更宽松的默认值（5 次）即可
process.env.LOGIN_MAX_ATTEMPTS = process.env.LOGIN_MAX_ATTEMPTS || '5';
process.env.LOGIN_ATTEMPT_WINDOW_MINUTES = process.env.LOGIN_ATTEMPT_WINDOW_MINUTES || '15';
process.env.LOGIN_LOCK_MINUTES = process.env.LOGIN_LOCK_MINUTES || '15';
// DATABASE_PATH 仅在 SQLite/sql.js 模式下使用；当前使用 MySQL，测试连同一个测试库。
// 如需隔离测试，可设置 DB_NAME=xiuxian_test，DB_PORT=3306 等。

// 确保测试数据目录存在
const testDataDir = path.resolve(__dirname, '../../test-data');
if (!fs.existsSync(testDataDir)) {
  fs.mkdirSync(testDataDir, { recursive: true });
}

// 导出测试辅助函数
export * from './helpers/database';
export * from './helpers/auth';

// 初始化测试数据库（schema + base data）
// 注意：实际初始化由 helpers/database.ts 通过 initTestDatabase() 完成。
// 此函数保留为兼容入口，但不再单独建连接。
export async function initTestSchema(): Promise<void> {
  const { initTestDatabase } = await import('./helpers/database');
  await initTestDatabase();
}