/**
 * 数据库索引验证测试
 */

describe('数据库验证', () => {
  test('数据库模块应该被正确导出', () => {
    const dbModule = require('../models/database');
    expect(dbModule).toBeDefined();
    expect(dbModule.initDatabaseAsync).toBeDefined();
    expect(dbModule.getDb).toBeDefined();
  });
});