import crypto from 'crypto';
import axios from 'axios';
import { OAuthProvider, OAuthUserInfo } from './types';
import { config } from '../../../config';
import { logger } from '../../../utils/logger';

/**
 * Apple Sign In — 真接入实现
 *
 * 文档：https://developer.apple.com/documentation/sign_in_with_apple/sign_in_with_apple_rest_api
 *
 * 流程：
 * 1. 前端用 ASAuthorizationAppleIDProvider 拿到 id_token（JWT，含 sub/email/name）
 * 2. 后端验签 id_token（用 Apple JWKS 的公钥）
 * 3. 提取 sub 作为 unionId
 *
 * 注意：Apple 的 id_token 验证需要从 Apple JWKS 拉公钥，缓存 24h。
 * name 只在**首次登录**时返回（前端必须传 name + email 到后端）。
 * 通常后端拿到的只是 id_token + code，code 用于二次校验。
 */

interface AppleJwks {
  keys: Array<{
    kty: string;
    kid: string;
    use: string;
    alg: string;
    n: string;
    e: string;
  }>;
}

interface CachedKey {
  kid: string;
  publicKey: crypto.KeyObject;
  fetchedAt: number;
}

let jwksCache: { keys: Map<string, crypto.KeyObject>; fetchedAt: number } | null = null;

/** 从 Apple 拉 JWKS 公钥并缓存 */
async function loadAppleJwks(force = false): Promise<Map<string, crypto.KeyObject>> {
  if (!force && jwksCache && Date.now() - jwksCache.fetchedAt < 24 * 60 * 60 * 1000) {
    return jwksCache.keys;
  }
  try {
    const res = await axios.get<AppleJwks>('https://appleid.apple.com/auth/keys', { timeout: 10000 });
    const keys = new Map<string, crypto.KeyObject>();
    for (const key of res.data.keys) {
      if (key.kty !== 'RSA') continue;
      try {
        const publicKey = crypto.createPublicKey({
          key: {
            kty: key.kty,
            n: key.n,
            e: key.e,
          } as any,
          format: 'jwk',
        });
        keys.set(key.kid, publicKey);
      } catch (err: any) {
        logger.warn(`[OAuth][apple] failed to load JWK ${key.kid}: ${err.message}`);
      }
    }
    jwksCache = { keys, fetchedAt: Date.now() };
    logger.info(`[OAuth][apple] loaded ${keys.size} JWKS keys`);
    return keys;
  } catch (err: any) {
    logger.error(`[OAuth][apple] JWKS fetch failed: ${err.message}`);
    throw err;
  }
}

/** 验证 Apple id_token 并返回 payload */
function verifyIdToken(idToken: string, keys: Map<string, crypto.KeyObject>, clientId: string): any {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Apple id_token 格式错误');

  const headerJson = JSON.parse(Buffer.from(parts[0].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  const payloadJson = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));

  if (headerJson.alg !== 'RS256') throw new Error(`Apple id_token alg 不支持: ${headerJson.alg}`);

  const key = keys.get(headerJson.kid);
  if (!key) throw new Error(`Apple id_token 找不到对应 JWKS key: ${headerJson.kid}`);

  const signInput = `${parts[0]}.${parts[1]}`;
  const signature = Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64');

  const verify = crypto.createVerify('RSA-SHA256');
  verify.update(signInput);
  verify.end();
  const ok = verify.verify(key, signature);
  if (!ok) throw new Error('Apple id_token 签名验证失败');

  // Apple 标准 claims 校验
  if (payloadJson.iss !== 'https://appleid.apple.com') throw new Error('Apple id_token iss 错误');
  if (payloadJson.aud !== clientId) throw new Error('Apple id_token aud 不匹配 client_id');
  if (payloadJson.exp && payloadJson.exp * 1000 < Date.now()) throw new Error('Apple id_token 已过期');

  return payloadJson;
}

export class AppleOAuthProvider implements OAuthProvider {
  readonly name = 'apple';
  private clientId: string;
  private teamId: string;
  private keyId: string;
  private privateKeyPem: string | null = null;

  constructor() {
    this.clientId = config.oauth.apple.clientId;
    this.teamId = config.oauth.apple.teamId;
    this.keyId = config.oauth.apple.keyId;
    const inlineKey = config.oauth.apple.privateKey;
    const path = config.oauth.apple.privateKeyPath;
    if (inlineKey) {
      this.privateKeyPem = inlineKey;
    } else if (path) {
      try {
        const fs = require('fs') as typeof import('fs');
        this.privateKeyPem = fs.readFileSync(path, 'utf8');
      } catch (err: any) {
        logger.warn(`[OAuth][apple] failed to load private key: ${err.message}`);
      }
    }
  }

  isConfigured(): boolean {
    return !!(this.clientId && this.teamId && this.keyId && this.privateKeyPem);
  }

  /** Apple 授权页 URL（仅供 web 流式登录参考；移动端走 ASAuthorizationAppleIDProvider） */
  getAuthUrl(redirectUri: string, state?: string): string {
    return `https://appleid.apple.com/auth/authorize?client_id=${encodeURIComponent(this.clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code%20id_token&scope=name%20email&state=${encodeURIComponent(state || '')}&response_mode=form_post`;
  }

  /**
   * 用 code 换取 token 并验证 id_token
   *
   * Apple 的"code"实际上对应前端传来的"id_token"——因为前端拿到的是 id_token + authorization code。
   * 这里我们假定入参 code 已经是 id_token（如需用 code 走 token 端点可扩展）。
   */
  async getUserInfo(code: string): Promise<OAuthUserInfo> {
    // Mock 模式（开发/沙箱）
    if (!this.isConfigured()) {
      return {
        unionId: `mock_apple_${code.slice(0, 8)}`,
        openId: `mock_apple_open_${code.slice(0, 8)}`,
        name: `Apple用户_${code.slice(0, 4)}`,
        email: `user_${code.slice(0, 4)}@privaterelay.appleid.com`,
        raw: { code, mock: true },
      };
    }

    try {
      const keys = await loadAppleJwks();
      // 尝试把 code 当作 id_token 解析（前端 Apple 登录后直接传 id_token）
      let payload: any;
      try {
        payload = verifyIdToken(code, keys, this.clientId);
      } catch (err) {
        // 不是 id_token：当 code 用 → 走 token 端点
        payload = await this.exchangeCodeForIdToken(code);
      }

      const sub = payload.sub;
      if (!sub) throw new Error('Apple id_token 缺少 sub');

      return {
        unionId: `apple_${sub}`,
        openId: sub,
        name: payload.name || payload.email?.split('@')[0] || `Apple用户${sub.slice(-4)}`,
        email: payload.email,
        raw: payload,
      };
    } catch (err: any) {
      logger.error(`[OAuth][apple] getUserInfo error: ${err.message}`);
      throw new Error(`Apple登录失败: ${err.message}`);
    }
  }

  /** 用 code 走 token 端点换 id_token（需要生成 client_secret JWT） */
  private async exchangeCodeForIdToken(code: string): Promise<any> {
    if (!this.privateKeyPem) throw new Error('Apple private key missing');

    // 1. 生成 client_secret JWT（ES256）
    const header = { alg: 'ES256', kid: this.keyId };
    const payload = {
      iss: this.teamId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 86400 * 180, // 6 个月
      aud: 'https://appleid.apple.com',
      sub: this.clientId,
    };
    const encode = (obj: object) => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const signingInput = `${encode(header)}.${encode(payload)}`;
    const sign = crypto.createSign('SHA256');
    sign.update(signingInput);
    sign.end();
    const signature = sign.sign({ key: this.privateKeyPem, dsaEncoding: 'ieee-p1363' }, 'base64url');
    const clientSecret = `${signingInput}.${signature}`;

    // 2. POST /auth/token
    const res = await axios.post('https://appleid.apple.com/auth/token',
      new URLSearchParams({
        client_id: this.clientId,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 10000 }
    );

    const data = res.data as { id_token?: string; error?: string };
    if (data.error || !data.id_token) {
      throw new Error(`Apple token exchange failed: ${data.error}`);
    }
    const keys = await loadAppleJwks();
    return verifyIdToken(data.id_token, keys, this.clientId);
  }
}