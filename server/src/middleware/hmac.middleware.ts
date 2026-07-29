import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { config } from '../config';
import { logger } from '../utils/logger';

/**
 * HMAC 请求签名校验中间件（T1.2）
 *
 * 用于防止敏感接口（登录/注册/改密/账号绑定）被重放、篡改。
 * 客户端需在请求头带：
 *   - X-Timestamp: 毫秒级 unix 时间戳
 *   - X-Nonce:     一次性随机串（防重放）
 *   - X-Signature: hex(HMAC-SHA256(secret, `${timestamp}\n${nonce}\n${METHOD}\n${path}\n${rawBody}`))
 *
 * 校验：
 *   1. 未配置 HMAC_SECRET 时：开发环境放行（灰度），生产环境拒绝（fail-closed）。
 *   2. 时间戳需在 ±TIMESTAMP_TOLERANCE 内。
 *   3. nonce 在窗口内不可复用（内存去重，单实例；多实例部署需换 Redis）。
 *   4. 签名需与服务端计算值 timing-safe 相等。
 */

const TIMESTAMP_TOLERANCE_MS = 5 * 60 * 1000; // ±5 分钟

/** nonce 去重存储：nonce → 过期时间戳(ms) */
const seenNonces = new Map<string, number>();

function rememberNonce(nonce: string): void {
  seenNonces.set(nonce, Date.now() + TIMESTAMP_TOLERANCE_MS);
}

function isNonceReplayed(nonce: string): boolean {
  const expiresAt = seenNonces.get(nonce);
  if (expiresAt && expiresAt > Date.now()) return true;
  return false;
}

/** 周期清理过期 nonce，避免内存无限增长 */
function cleanupNonces(): void {
  const now = Date.now();
  for (const [nonce, expiresAt] of seenNonces) {
    if (expiresAt <= now) seenNonces.delete(nonce);
  }
}
const nonceCleanupTimer = setInterval(cleanupNonces, 60_000);
nonceCleanupTimer.unref?.();

function fail(res: Response, message: string): void {
  res.status(401).json({ code: 401, message, timestamp: Date.now() });
}

export function hmacSignature(req: Request, res: Response, next: NextFunction): void {
  const secret = config.security.hmacSecret;

  if (!secret) {
    if (config.nodeEnv === 'production') {
      logger.error('[HMAC] HMAC_SECRET 未配置，生产环境拒绝敏感请求');
      fail(res, '服务端签名校验未就绪');
      return;
    }
    // 开发环境：灰度放行
    next();
    return;
  }

  const timestamp = req.header('x-timestamp') || '';
  const nonce = req.header('x-nonce') || '';
  const signature = req.header('x-signature') || '';

  if (!timestamp || !nonce || !signature) {
    fail(res, '缺少签名请求头');
    return;
  }

  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > TIMESTAMP_TOLERANCE_MS) {
    fail(res, '请求时间戳无效或已过期');
    return;
  }

  if (isNonceReplayed(nonce)) {
    logger.warn(`[HMAC] 检测到重放 nonce=${nonce} path=${req.path}`);
    fail(res, '重复请求');
    return;
  }

  const rawBody = req.rawBody ?? (req.body && Object.keys(req.body).length ? JSON.stringify(req.body) : '');
  const method = req.method.toUpperCase();
  // 用 originalUrl 的 path 部分（不含 query）与客户端约定一致
  const path = req.originalUrl.split('?')[0];
  const signStr = `${timestamp}\n${nonce}\n${method}\n${path}\n${rawBody}`;
  const expected = crypto.createHmac('sha256', secret).update(signStr, 'utf8').digest('hex');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    logger.warn(`[HMAC] 签名不匹配 path=${path}`);
    fail(res, '签名校验失败');
    return;
  }

  rememberNonce(nonce);
  next();
}

/**
 * 生成请求签名（供客户端 SDK / 测试使用）。
 * 返回需要携带的三个请求头值。
 */
export function signRequest(params: {
  secret: string;
  method: string;
  path: string;
  body?: string;
  timestamp?: number;
  nonce?: string;
}): { 'X-Timestamp': string; 'X-Nonce': string; 'X-Signature': string } {
  const timestamp = String(params.timestamp ?? Date.now());
  const nonce = params.nonce ?? crypto.randomBytes(16).toString('hex');
  const method = params.method.toUpperCase();
  const body = params.body ?? '';
  const signStr = `${timestamp}\n${nonce}\n${method}\n${params.path}\n${body}`;
  const signature = crypto.createHmac('sha256', params.secret).update(signStr, 'utf8').digest('hex');
  return { 'X-Timestamp': timestamp, 'X-Nonce': nonce, 'X-Signature': signature };
}
