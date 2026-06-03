import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { tokenBlacklistRepository } from '../models/token-blacklist.repository';
import { AppError } from '../utils/errors';

// 扩展 Request 类型
declare global {
  namespace Express {
    interface Request {
      userId?: string;
      tokenJti?: string;
      tokenExp?: number;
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

// 认证中间件 - 支持 Cookie 或 Header
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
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
    if (decoded.jti && authService.isTokenBlacklisted(decoded.jti)) {
      res.status(401).json({
        code: 401,
        message: 'Token 已失效，请重新登录',
        timestamp: Date.now(),
      });
      return;
    }

    // 检查密码变更后旧 token 是否失效（基于 token 签发时间）
    const revokedAt = tokenBlacklistRepository.getUserRevokedAt(decoded.userId);
    if (revokedAt && decoded.exp) {
      // token 的 iat 在 jwt.sign 时自动生成，从 exp 推算 iat
      // 或者直接检查：如果 token 过期时间早于撤销时间+最短有效期，说明是旧 token
      // 简化方案：检查 token 签发时间（exp - 默认有效期 vs revokedAt）
      // 最可靠方案：使用 jwt.decode 获取 iat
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
    next();
  } catch (error) {
    res.status(401).json({
      code: 401,
      message: '登录已过期，请重新登录',
      timestamp: Date.now(),
    });
  }
}

// 可选认证中间件（不强制要求登录）
export function optionalAuthMiddleware(req: Request, res: Response, next: NextFunction): void {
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
      if (decoded.jti && authService.isTokenBlacklisted(decoded.jti)) {
        req.userId = undefined;
      } else {
        // 检查密码变更后旧 token 是否失效
        const revokedAt = tokenBlacklistRepository.getUserRevokedAt(decoded.userId);
        if (revokedAt && decoded.exp) {
          const jwt = require('jsonwebtoken');
          try {
            const payload = jwt.decode(token) as { iat?: number } | null;
            if (payload?.iat) {
              const tokenIssuedAt = new Date(payload.iat * 1000).toISOString();
              if (tokenIssuedAt < revokedAt) {
                req.userId = undefined;
                return next();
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
}

// 404 处理
export function notFoundHandler(req: Request, res: Response, next: NextFunction): void {
  res.status(404).json({
    code: 404,
    message: `路由 ${req.method} ${req.path} 不存在`,
    timestamp: Date.now(),
  });
}
