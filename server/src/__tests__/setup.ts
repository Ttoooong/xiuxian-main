// 测试环境配置
import path from 'path';

// 设置测试环境变量
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-testing-only';
process.env.JWT_EXPIRES_IN = '1h';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
process.env.DATABASE_PATH = ':memory:';

// 确保测试数据目录存在
const testDataDir = path.resolve(__dirname, '../../test-data');
const fs = require('fs');
if (!fs.existsSync(testDataDir)) {
  fs.mkdirSync(testDataDir, { recursive: true });
}

// 导出测试辅助函数
export * from './helpers/database';
export * from './helpers/auth';
