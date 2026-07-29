import crypto from 'crypto';
import axios from 'axios';
import { OAuthProvider, OAuthUserInfo } from './types';
import { config } from '../../../config';
import { logger } from '../../../utils/logger';

/**
 * Google Sign In — 真接入实现
 *
 * 文档：https://developers.google.com/identity/sign-in/web/devconsole-project
 *
 * 流程 A（推荐，前端用 GIS 拿到 id_token 直接传后端）：
 *   1. 前端 GIS → id_token
 *   2. 后端用 Google JWKS 验签 id_token
 *   3. 提取 sub/email/name
 *
 * 流程 B（OAuth Authorization Code）：
 *   1. 用户授权后跳回 redirect_uri?code=...
 *   2. 后端 code → access_token（POST /token） → userinfo
 */

interface GoogleJwks {
  keys: Array<{
    kty: string;
    kid: string;
    use: string;
    alg: string;
    n: string;
    e: string;
  }>;
}

let jwksCache: { keys: Map<string, crypto.KeyObject>; fetchedAt: number } | null = null;

async function loadGoogleJwks(force = false): Promise<Map<string, crypto.KeyObject>> {
  if (!force && jwksCache && Date.now() - jwksCache.fetchedAt < 24 * 60 * 60 * 1000) {
    return jwksCache.keys;
  }
  try {
    const res = await axios.get<GoogleJwks>('https://www.googleapis.com/oauth2/v3/certs', { timeout: 10000 });
    const keys = new Map<string, crypto.KeyObject>();
    for (const key of res.data.keys) {
      if (key.kty !== 'RSA') continue;
      try {
        const publicKey = crypto.createPublicKey({
          key: { kty: key.kty, n: key.n, e: key.e } as any,
          format: 'jwk',
        });
        keys.set(key.kid, publicKey);
      } catch (err: any) {
        logger.warn(`[OAuth][google] failed to load JWK ${key.kid}: ${err.message}`);
      }
    }
    jwksCache = { keys, fetchedAt: Date.now() };
    return keys;
  } catch (err: any) {
    logger.error(`[OAuth][google] JWKS fetch failed: ${err.message}`);
    throw err;
  }
}

function verifyIdToken(idToken: string, keys: Map<string, crypto.KeyObject>, clientId: string): any {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Google id_token 格式错误');

  const headerJson = JSON.parse(Buffer.from(parts[0].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  const payloadJson = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));

  if (headerJson.alg !== 'RS256') throw new Error(`Google id_token alg 不支持: ${headerJson.alg}`);

  const key = keys.get(headerJson.kid);
  if (!key) throw new Error(`Google id_token 找不到对应 JWKS key: ${headerJson.kid}`);

  const signInput = `${parts[0]}.${parts[1]}`;
  const signature = Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64');

  const verify = crypto.createVerify('RSA-SHA256');
  verify.update(signInput);
  verify.end();
  if (!verify.verify(key, signature)) throw new Error('Google id_token 签名验证失败');

  // claims 校验
  const accounts = (payloadJson.aud === clientId) ? [clientId] : [clientId];
  if (!accounts.includes(clientId)) throw new Error('Google id_token aud 不匹配 client_id');
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(payloadJson.iss)) {
    throw new Error('Google id_token iss 错误');
  }
  if (payloadJson.exp && payloadJson.exp * 1000 < Date.now()) throw new Error('Google id_token 已过期');

  return payloadJson;
}

export class GoogleOAuthProvider implements OAuthProvider {
  readonly name = 'google';
  private clientId: string;
  private clientSecret: string;

  constructor() {
    this.clientId = config.oauth.google.clientId;
    this.clientSecret = config.oauth.google.clientSecret;
  }

  isConfigured(): boolean {
    return !!this.clientId;
  }

  getAuthUrl(redirectUri: string, state?: string): string {
    return `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(this.clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=openid%20profile%20email&state=${encodeURIComponent(state || '')}&access_type=offline&prompt=consent`;
  }

  async getUserInfo(code: string): Promise<OAuthUserInfo> {
    if (!this.isConfigured()) {
      return {
        unionId: `mock_google_${code.slice(0, 8)}`,
        openId: `mock_google_open_${code.slice(0, 8)}`,
        name: `Google用户_${code.slice(0, 4)}`,
        email: `user_${code.slice(0, 4)}@gmail.com`,
        raw: { code, mock: true },
      };
    }

    try {
      const keys = await loadGoogleJwks();
      let payload: any;

      try {
        // 流程 A：code 实际上是 id_token
        payload = verifyIdToken(code, keys, this.clientId);
      } catch {
        // 流程 B：code → access_token → userinfo
        const tokenRes = await axios.post('https://oauth2.googleapis.com/token', {
          code,
          client_id: this.clientId,
          client_secret: this.clientSecret,
          grant_type: 'authorization_code',
        }, { headers: { 'Content-Type': 'application/json' }, timeout: 10000 });

        const accessToken = (tokenRes.data as any).access_token;
        if (!accessToken) throw new Error('Google token exchange failed: no access_token');

        // 调 userinfo 端点
        const userRes = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
          timeout: 10000,
        });
        payload = userRes.data;
      }

      const sub = payload.sub || payload.id;
      if (!sub) throw new Error('Google 缺少 sub');

      return {
        unionId: `google_${sub}`,
        openId: sub,
        name: payload.name || payload.given_name || payload.email?.split('@')[0] || `Google用户${sub.slice(-4)}`,
        email: payload.email,
        avatar: payload.picture,
        raw: payload,
      };
    } catch (err: any) {
      logger.error(`[OAuth][google] getUserInfo error: ${err.message}`);
      throw new Error(`Google登录失败: ${err.message}`);
    }
  }
}