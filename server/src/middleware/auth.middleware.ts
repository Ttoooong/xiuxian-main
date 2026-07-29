import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { tokenBlacklistRepository } from '../models/token-blacklist.repository';
import { setUserContext, clearUserContext } from '../utils/sentry';

// 扩展 Request 类型
declare global {
  namespace Express {
    interface Request {
      userId?: string;
      tokenJti?: string;
      tokenExp?: number;
      rawBody?: string;
    }
  }
}

// Cookie 名称
const SESSION_COOKIE_NAME = 'xiuxian_sid';
const COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000; // 30 天

// 设置会话 Cookie
export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
  });
}

// 清除会话 Cookie
export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
  });
}

// 从 Cookie 获取 token
function getTokenFromCookie(req: Request): string | undefined {
  return req.cookies?.[SESSION_COOKIE_NAME];
}

// 异步运行中间件的辅助函数
const runAsync = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

// 认证中间件 - 支持 Cookie 或 Header
export const authMiddleware = runAsync(async (req, res, next) => {
  // 优先从 Cookie 获取 token
  let token = getTokenFromCookie(req);

  // 其次从 Authorization header 获取
  if (!token) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }
  }

  if (!token) {
    res.status(401).json({
      code: 401,
      message: '请先登录',
      timestamp: Date.now(),
    });
    return;
  }

  try {
    const decoded = authService.verifyToken(token);

    // 检查 token 是否在黑名单中
    if (decoded.jti && (await authService.isTokenBlacklisted(decoded.jti))) {
      res.status(401).json({
        code: 401,
        message: 'Token 已失效，请重新登录',
        timestamp: Date.now(),
      });
      return;
    }

    // 检查密码变更后旧 token 是否失效（基于 token 签发时间）
    const revokedAt = await tokenBlacklistRepository.getUserRevokedAt(decoded.userId);
    if (revokedAt && decoded.exp) {
      const jwt = require('jsonwebtoken');
      try {
        const payload = jwt.decode(token) as { iat?: number } | null;
        if (payload?.iat) {
          const tokenIssuedAt = new Date(payload.iat * 1000).toISOString();
          if (tokenIssuedAt < revokedAt) {
            res.status(401).json({
              code: 401,
              message: '密码已变更，请重新登录',
              timestamp: Date.now(),
            });
            return;
          }
        }
      } catch {
        // decode 失败，继续走正常流程
      }
    }

    req.userId = decoded.userId;
    req.tokenJti = decoded.jti;
    req.tokenExp = decoded.exp;

    // 设置 Sentry 用户上下文（用于错误追踪）
    setUserContext(decoded.userId);

    next();
  } catch (error) {
    res.status(401).json({
      code: 401,
      message: '登录已过期，请重新登录',
      timestamp: Date.now(),
    });
  }
});

// 可选认证中间件（不强制要求登录）
export const optionalAuthMiddleware = runAsync(async (req, res, next) => {
  // 优先从 Cookie 获取
  let token = getTokenFromCookie(req);

  // 其次从 Authorization header
  if (!token) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }
  }

  if (token) {
    try {
      const decoded = authService.verifyToken(token);

      // 检查 token 是否在黑名单中
      if (decoded.jti && (await authService.isTokenBlacklisted(decoded.jti))) {
        req.userId = undefined;
      } else {
        // 检查密码变更后旧 token 是否失效
        const revokedAt = await tokenBlacklistRepository.getUserRevokedAt(decoded.userId);
        if (revokedAt && decoded.exp) {
          const jwt = require('jsonwebtoken');
          try {
            const payload = jwt.decode(token) as { iat?: number } | null;
            if (payload?.iat) {
              const tokenIssuedAt = new Date(payload.iat * 1000).toISOString();
              if (tokenIssuedAt < revokedAt) {
                req.userId = undefined;
                next();
                return;
              }
            }
          } catch {
            // decode 失败，继续
          }
        }
        req.userId = decoded.userId;
        req.tokenJti = decoded.jti;
      }
    } catch (error) {
      // 忽略错误，继续执行
    }
  }

  next();
});

// 404 处理
export function notFoundHandler(req: Request, res: Response, next: NextFunction): void {
  res.status(404).json({
    code: 404,
    message: `路由 ${req.method} ${req.path} 不存在`,
    timestamp: Date.now(),
  });
}