import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { Request, Response } from 'express';
import { logger } from '../utils/logger';

// 限流存储：单实例使用内存（默认），多实例可通过 REDIS_URL 环境变量切换到 Redis
// 当前项目使用 MySQL 容器（myself-sql），单实例部署，内存存储完全适用
let store: any = undefined;
if (process.env.REDIS_URL) {
  try {
    // 动态导入 Redis store（需要安装 rate-limit-redis 和 ioredis）
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const RedisStore = require('rate-limit-redis').default;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Redis = require('ioredis');
    const redisClient = new Redis(process.env.REDIS_URL);
    store = new RedisStore({ sendCommand: (...args: string[]) => redisClient.call(...args) });
    logger.info('Rate limiter using Redis store');
  } catch (e) {
    logger.warn('Redis rate limiter setup failed, falling back to memory store', { error: e });
  }
}

// 公开路由限流（登录、注册等）
export const authRateLimiter = rateLimit({
  ...(store ? { store } : {}),
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 20, // 每次最多20个请求
  message: {
    code: 429,
    message: '请求过于频繁，请稍后再试',
    timestamp: Date.now(),
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req: Request, res: Response) => {
    res.status(429).json({
      code: 429,
      message: '请求过于频繁，请15分钟后再试',
      timestamp: Date.now(),
    });
  },
});

// 通用 API 限流
export const apiRateLimiter = rateLimit({
  ...(store ? { store } : {}),
  windowMs: 60 * 1000, // 1分钟
  max: 100, // 每分钟最多100个请求
  message: {
    code: 429,
    message: '请求过于频繁，请稍后再试',
    timestamp: Date.now(),
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req: Request, res: Response) => {
    res.status(429).json({
      code: 429,
      message: '请求过于频繁，请1分钟后再试',
      timestamp: Date.now(),
    });
  },
});

// 严格限流（用于敏感操作）
export const strictRateLimiter = rateLimit({
  ...(store ? { store } : {}),
  windowMs: 60 * 60 * 1000, // 1小时
  max: 5, // 每小时最多5个请求
  message: {
    code: 429,
    message: '操作过于频繁，请稍后再试',
    timestamp: Date.now(),
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req: Request, res: Response) => {
    res.status(429).json({
      code: 429,
      message: '操作过于频繁，请1小时后再试',
      timestamp: Date.now(),
    });
  },
});

// 上传限流（防 DoS / 配额滥用）
// 每个登录用户每小时最多 60 次上传；超过 413（Payload Too Large）也由 multer 处理
export const uploadRateLimiter = rateLimit({
  ...(store ? { store } : {}),
  windowMs: 60 * 60 * 1000, // 1小时
  max: 60,
  message: {
    code: 429,
    message: '上传过于频繁，请稍后再试',
    timestamp: Date.now(),
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => req.userId ? `upload:${req.userId}` : `upload:${ipKeyGenerator(req.ip || '')}`,
  handler: (req: Request, res: Response) => {
    res.status(429).json({
      code: 429,
      message: '上传过于频繁，请1小时后再试',
      timestamp: Date.now(),
    });
  },
});
