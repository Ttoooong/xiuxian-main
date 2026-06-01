/**
 * 安全修复验证测试
 * 验证所有安全相关修复是否正确工作
 */

import { config } from '../config';
import { authRateLimiter, strictRateLimiter, apiRateLimiter } from '../middleware/rate-limiter';

describe('限流器配置验证', () => {
  test('authRateLimiter 应该存在', () => {
    expect(authRateLimiter).toBeDefined();
  });

  test('apiRateLimiter 应该存在', () => {
    expect(apiRateLimiter).toBeDefined();
  });

  test('strictRateLimiter 应该存在', () => {
    expect(strictRateLimiter).toBeDefined();
  });
});

describe('配置完整性验证', () => {
  test('JWT 配置应该正确加载', () => {
    expect(config.jwt).toBeDefined();
    expect(config.jwt.secret).toBeDefined();
    expect(config.jwt.expiresIn).toBeDefined();
    expect(config.jwt.refreshExpiresIn).toBeDefined();
  });

  test('数据库配置应该正确加载', () => {
    expect(config.database).toBeDefined();
    expect(config.database.type).toBeDefined();
  });

  test('真气转换配置应该在合理范围内', () => {
    expect(config.qi.perStep).toBeGreaterThanOrEqual(1);
    expect(config.qi.perRunningKm).toBeGreaterThanOrEqual(100);
    expect(config.qi.perGoodSleep).toBeGreaterThan(0);
  });

  test('天劫配置应该正确加载', () => {
    expect(config.tribulation).toBeDefined();
    expect(config.tribulation.lianqi).toBeGreaterThan(0);
    expect(config.tribulation.zhuji).toBeGreaterThan(0);
    expect(config.tribulation.jindan).toBeGreaterThan(0);
    expect(config.tribulation.yuanying).toBeGreaterThan(0);
  });
});

describe('JWT Secret 验证', () => {
  test('JWT secret 不应该是常见的默认密钥', () => {
    const forbiddenSecrets = [
      'your-secret-key',
      'secret',
      'changeme',
      'password',
      '123456',
    ];

    expect(forbiddenSecrets).not.toContain(config.jwt.secret);
  });

  test('JWT secret 不应该为空', () => {
    expect(config.jwt.secret.length).toBeGreaterThan(0);
  });
});