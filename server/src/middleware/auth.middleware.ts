import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';

// 扩展 Request 类型
declare global {
  namespace Express {
    interface Request {
      userId?: string;
      tokenJti?: string;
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
  res.clearCookie(SESSION_COOKIE_NAME);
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

    req.userId = decoded.userId;
    req.tokenJti = decoded.jti;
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
        // 黑名单中的 token 视为未登录
        req.userId = undefined;
      } else {
        req.userId = decoded.userId;
        req.tokenJti = decoded.jti;
      }
    } catch (error) {
      // 忽略错误，继续执行
    }
  }

  next();
}

// 错误处理中间件
export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction): void {
  console.error('Error:', err);

  const isBusinessError = err.message.includes('不存在') || 
                          err.message.includes('已存在') ||
                          err.message.includes('错误') ||
                          err.message.includes('不足') ||
                          err.message.includes('无效');

  if (isBusinessError) {
    res.status(400).json({
      code: 400,
      message: err.message,
      timestamp: Date.now(),
    });
    return;
  }

  res.status(500).json({
    code: 500,
    message: '服务器内部错误',
    timestamp: Date.now(),
  });
}

// 404 处理
export function notFoundHandler(req: Request, res: Response, next: NextFunction): void {
  res.status(404).json({
    code: 404,
    message: `路由 ${req.method} ${req.path} 不存在`,
    timestamp: Date.now(),
  });
}
