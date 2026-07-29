import crypto from 'crypto';
import db from '../../models/database';

export interface ABTestConfig {
  id: string;
  name: string;
  variants: string[];
  weights: number[];  // 权重数组，总和=100
  targetAudience?: string; // all | new_user | vip | etc
}

// 内置 A/B 测试配置（可从数据库加载）
const DEFAULT_TESTS: ABTestConfig[] = [
  {
    id: 'ab_vip_price',
    name: 'VIP 定价测试',
    variants: ['control', 'discount_20', 'discount_30'],
    weights: [50, 30, 20],
    targetAudience: 'all',
  },
  {
    id: 'ab_onboarding',
    name: '引导流程测试',
    variants: ['control', 'short', 'gamified'],
    weights: [60, 20, 20],
    targetAudience: 'new_user',
  },
];

export class ABTestService {
  getTests(): ABTestConfig[] {
    return DEFAULT_TESTS;
  }

  // 获取用户的分组（基于 user_id 的确定性哈希）
  getVariant(userId: string, test: ABTestConfig): string {
    const hash = crypto.createHash('md5').update(`${test.id}:${userId}`).digest('hex');
    const hashNum = parseInt(hash.slice(0, 8), 16) % 100;
    let cumulative = 0;
    for (let i = 0; i < test.variants.length; i++) {
      cumulative += test.weights[i];
      if (hashNum < cumulative) {
        return test.variants[i];
      }
    }
    return test.variants[0];
  }

  // 记录曝光
  async recordExposure(userId: string, testId: string, variant: string): Promise<void> {
    try {
      await db.run(
        `INSERT INTO analytics_events (id, user_id, event, params, created_at)
         VALUES (?, ?, 'ab_test_exposure', ?, ?)`,
        [crypto.randomUUID(), userId, JSON.stringify({ testId, variant }), new Date().toISOString()]
      );
    } catch {
      // 静默失败
    }
  }

  // 记录转化
  async recordConversion(userId: string, testId: string, event: string): Promise<void> {
    try {
      await db.run(
        `INSERT INTO analytics_events (id, user_id, event, params, created_at)
         VALUES (?, ?, 'ab_test_conversion', ?, ?)`,
        [crypto.randomUUID(), userId, JSON.stringify({ testId, event }), new Date().toISOString()]
      );
    } catch {
      // 静默失败
    }
  }
}

export const abTestService = new ABTestService();