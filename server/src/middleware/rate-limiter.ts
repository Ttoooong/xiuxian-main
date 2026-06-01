import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';

// 公开路由限流（登录、注册等）
export const authRateLimiter = rateLimit({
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
