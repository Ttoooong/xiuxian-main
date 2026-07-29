import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { config } from '../config';

// 安全的方法列表（不检查 CSRF）
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

// 从 cookie 中读取 csrf-token，与 X-CSRF-Token header 比对
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  if (SAFE_METHODS.includes(req.method)) {
    next();
    return;
  }

  // API 使用 Bearer token 认证，CSRF 风险很低
  // 此中间件作为纵深防御：检查 X-CSRF-Token header
  if (config.nodeEnv === 'production') {
    const headerToken = req.headers['x-csrf-token'] as string | undefined;
    const cookieToken = req.cookies?.['csrf-token'] as string | undefined;

    if (!headerToken || !cookieToken || headerToken !== cookieToken) {
      res.status(403).json({
        code: 403,
        message: 'CSRF token validation failed',
      });
      return;
    }
  }

  next();
}

// 生成 CSRF token 并写入 cookie
export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

// 设置 CSRF token cookie 的中间件
export function setCsrfCookie(req: Request, res: Response, next: NextFunction): void {
  if (!req.cookies?.['csrf-token']) {
    const token = generateCsrfToken();
    res.cookie('csrf-token', token, {
      httpOnly: true,
      secure: config.nodeEnv === 'production',
      sameSite: 'strict',
      maxAge: 24 * 60 * 60 * 1000, // 24h
    });
  }
  next();
}