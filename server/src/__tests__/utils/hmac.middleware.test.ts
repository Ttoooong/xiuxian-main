// HMAC 签名中间件单元测试（T7a）
// 依赖：setup.ts 已设置 HMAC_SECRET（config 单例加载时读取）。

import { hmacSignature, signRequest } from '../../middleware/hmac.middleware';
import { config } from '../../config';

type Handler = (req: any, res: any, next: () => void) => void;

function mkRes() {
  return {
    statusCode: 200,
    body: undefined as any,
    status(code: number) { this.statusCode = code; return this; },
    json(payload: any) { this.body = payload; return this; },
  } as any;
}

function mkReq(opts: {
  method?: string;
  path?: string;
  originalUrl?: string;
  headers?: Record<string, string>;
  body?: any;
  rawBody?: string;
}) {
  const hdrs: Record<string, string> = { ...(opts.headers || {}) };
  return {
    method: (opts.method || 'POST').toUpperCase(),
    path: opts.path || '/api/v1/auth/login',
    originalUrl: opts.originalUrl ?? (opts.path || '/api/v1/auth/login'),
    body: opts.body,
    rawBody: opts.rawBody,
    header(name: string) {
      const k = name.toLowerCase();
      for (const hk of Object.keys(hdrs)) {
        if (hk.toLowerCase() === k) return hdrs[hk];
      }
      return undefined;
    },
  } as any;
}

function run(middleware: Handler, req: any, res: any): { nextCalled: boolean } {
  let nextCalled = false;
  middleware(req, res, () => { nextCalled = true; });
  return { nextCalled };
}

describe('hmac.middleware（HMAC 请求签名校验）', () => {
  const SECRET = config.security.hmacSecret;
  if (!SECRET) {
    throw new Error('HMAC_SECRET must be set before this test file is loaded');
  }

  const METHOD = 'POST';
  const PATH = '/api/v1/auth/login';
  const BODY = JSON.stringify({ username: 'alice', password: 'secret123' });

  describe('signRequest 生成签名 + hmacSignature 校验签名', () => {
    it('合法签名应通过校验（next 被调用）', () => {
      const signed = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY });
      const req = mkReq({
        method: METHOD,
        path: PATH,
        originalUrl: PATH,
        headers: {
          'x-timestamp': signed['X-Timestamp'],
          'x-nonce': signed['X-Nonce'],
          'x-signature': signed['X-Signature'],
        },
        body: JSON.parse(BODY),
        rawBody: BODY,
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(true);
      expect(res.statusCode).toBe(200);
    });

    it('GET 请求（无 body）也应能签名并通过', () => {
      const signed = signRequest({ secret: SECRET, method: 'GET', path: '/api/v1/users/me', body: '' });
      const req = mkReq({
        method: 'GET',
        path: '/api/v1/users/me',
        originalUrl: '/api/v1/users/me',
        headers: {
          'x-timestamp': signed['X-Timestamp'],
          'x-nonce': signed['X-Nonce'],
          'x-signature': signed['X-Signature'],
        },
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(true);
    });

    it('不同 method 应使用对应大写形式参与签名（与服务端一致）', () => {
      const lower = signRequest({ secret: SECRET, method: 'post', path: PATH, body: BODY });
      const req = mkReq({
        method: 'POST',
        path: PATH,
        originalUrl: PATH,
        headers: {
          'x-timestamp': lower['X-Timestamp'],
          'x-nonce': lower['X-Nonce'],
          'x-signature': lower['X-Signature'],
        },
        body: JSON.parse(BODY),
        rawBody: BODY,
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(true);
    });

    it('带 query string 的 originalUrl 应只取 path 部分参与签名', () => {
      const signed = signRequest({ secret: SECRET, method: 'GET', path: '/api/v1/users', body: '' });
      const req = mkReq({
        method: 'GET',
        path: '/api/v1/users',
        originalUrl: '/api/v1/users?page=1&size=20',
        headers: {
          'x-timestamp': signed['X-Timestamp'],
          'x-nonce': signed['X-Nonce'],
          'x-signature': signed['X-Signature'],
        },
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(true);
    });
  });

  describe('签名错误应被拒绝', () => {
    it('篡改请求体应导致签名校验失败', () => {
      const signed = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY });
      const req = mkReq({
        method: METHOD,
        path: PATH,
        originalUrl: PATH,
        headers: {
          'x-timestamp': signed['X-Timestamp'],
          'x-nonce': signed['X-Nonce'],
          'x-signature': signed['X-Signature'],
        },
        body: JSON.parse(BODY),
        rawBody: JSON.stringify({ username: 'alice', password: 'different-password' }),
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(false);
      expect(res.statusCode).toBe(401);
      expect(res.body.message).toBe('签名校验失败');
    });

    it('篡改签名（最后一位翻位）应被拒绝', () => {
      const cryptoLib = require('crypto');
      const signed = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY });
      const sig = signed['X-Signature'];
      const tampered = sig.slice(0, -1) + (sig.endsWith('a') ? 'b' : 'a');
      // 防御：若末尾碰巧翻位后还是同长度但已变
      expect(tampered).not.toBe(sig);
      // 加固：使用 crypto 重新生成一个确定不同的 signature
      const sig2 = cryptoLib.createHmac('sha256', 'A'.repeat(SECRET.length))
        .update(`${signed['X-Timestamp']}\n${signed['X-Nonce']}\n${METHOD}\n${PATH}\n${BODY}`)
        .digest('hex');
      const req = mkReq({
        method: METHOD,
        path: PATH,
        originalUrl: PATH,
        headers: {
          'x-timestamp': signed['X-Timestamp'],
          'x-nonce': signed['X-Nonce'],
          'x-signature': sig2,
        },
        body: JSON.parse(BODY),
        rawBody: BODY,
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(false);
      expect(res.statusCode).toBe(401);
      expect(res.body.message).toBe('签名校验失败');
    });

    it('用错误密钥签名的请求应被拒绝', () => {
      const signed = signRequest({ secret: 'wrong-secret-key-12345678901234567890', method: METHOD, path: PATH, body: BODY });
      const req = mkReq({
        method: METHOD,
        path: PATH,
        originalUrl: PATH,
        headers: {
          'x-timestamp': signed['X-Timestamp'],
          'x-nonce': signed['X-Nonce'],
          'x-signature': signed['X-Signature'],
        },
        body: JSON.parse(BODY),
        rawBody: BODY,
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(false);
      expect(res.statusCode).toBe(401);
      expect(res.body.message).toBe('签名校验失败');
    });
  });

  describe('缺失请求头', () => {
    it('缺 X-Timestamp 应被拒绝', () => {
      const signed = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY });
      const req = mkReq({
        method: METHOD,
        path: PATH,
        originalUrl: PATH,
        headers: { 'x-nonce': signed['X-Nonce'], 'x-signature': signed['X-Signature'] },
        body: JSON.parse(BODY),
        rawBody: BODY,
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(false);
      expect(res.body.message).toBe('缺少签名请求头');
    });

    it('缺 X-Nonce 应被拒绝', () => {
      const signed = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY });
      const req = mkReq({
        method: METHOD,
        path: PATH,
        originalUrl: PATH,
        headers: { 'x-timestamp': signed['X-Timestamp'], 'x-signature': signed['X-Signature'] },
        body: JSON.parse(BODY),
        rawBody: BODY,
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(false);
      expect(res.body.message).toBe('缺少签名请求头');
    });

    it('缺 X-Signature 应被拒绝', () => {
      const signed = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY });
      const req = mkReq({
        method: METHOD,
        path: PATH,
        originalUrl: PATH,
        headers: { 'x-timestamp': signed['X-Timestamp'], 'x-nonce': signed['X-Nonce'] },
        body: JSON.parse(BODY),
        rawBody: BODY,
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(false);
      expect(res.body.message).toBe('缺少签名请求头');
    });
  });

  describe('时间戳窗口', () => {
    it('过期时间戳（>5 分钟前）应被拒绝', () => {
      const oldTs = Date.now() - 6 * 60 * 1000;
      const signed = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY, timestamp: oldTs });
      const req = mkReq({
        method: METHOD,
        path: PATH,
        originalUrl: PATH,
        headers: {
          'x-timestamp': signed['X-Timestamp'],
          'x-nonce': signed['X-Nonce'],
          'x-signature': signed['X-Signature'],
        },
        body: JSON.parse(BODY),
        rawBody: BODY,
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(false);
      expect(res.body.message).toBe('请求时间戳无效或已过期');
    });

    it('未来时间戳（>5 分钟后）应被拒绝（防止时钟漂移滥用）', () => {
      const futureTs = Date.now() + 6 * 60 * 1000;
      const signed = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY, timestamp: futureTs });
      const req = mkReq({
        method: METHOD,
        path: PATH,
        originalUrl: PATH,
        headers: {
          'x-timestamp': signed['X-Timestamp'],
          'x-nonce': signed['X-Nonce'],
          'x-signature': signed['X-Signature'],
        },
        body: JSON.parse(BODY),
        rawBody: BODY,
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(false);
      expect(res.body.message).toBe('请求时间戳无效或已过期');
    });

    it('非数字时间戳应被拒绝', () => {
      const req = mkReq({
        method: METHOD,
        path: PATH,
        originalUrl: PATH,
        headers: { 'x-timestamp': 'not-a-number', 'x-nonce': 'n1', 'x-signature': 'abc' },
        body: JSON.parse(BODY),
        rawBody: BODY,
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(false);
      expect(res.body.message).toBe('请求时间戳无效或已过期');
    });
  });

  describe('nonce 重放保护', () => {
    it('同一 nonce 在窗口内第二次出现应被拒绝', () => {
      const cryptoLib = require('crypto');
      const nonce = 'fixed-nonce-' + cryptoLib.randomBytes(8).toString('hex');
      const signed = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY, nonce });

      // 第一次请求：通过
      const req1 = mkReq({
        method: METHOD, path: PATH, originalUrl: PATH,
        headers: { 'x-timestamp': signed['X-Timestamp'], 'x-nonce': nonce, 'x-signature': signed['X-Signature'] },
        body: JSON.parse(BODY), rawBody: BODY,
      });
      const res1 = mkRes();
      const { nextCalled: ok1 } = run(hmacSignature as Handler, req1, res1);
      expect(ok1).toBe(true);

      // 第二次相同 nonce：拒绝
      const req2 = mkReq({
        method: METHOD, path: PATH, originalUrl: PATH,
        headers: { 'x-timestamp': signed['X-Timestamp'], 'x-nonce': nonce, 'x-signature': signed['X-Signature'] },
        body: JSON.parse(BODY), rawBody: BODY,
      });
      const res2 = mkRes();
      const { nextCalled: ok2 } = run(hmacSignature as Handler, req2, res2);
      expect(ok2).toBe(false);
      expect(res2.body.message).toBe('重复请求');
    });

    it('不同 nonce 应被允许', () => {
      const s1 = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY });
      const s2 = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY });
      expect(s1['X-Nonce']).not.toBe(s2['X-Nonce']);

      const req1 = mkReq({
        method: METHOD, path: PATH, originalUrl: PATH,
        headers: { 'x-timestamp': s1['X-Timestamp'], 'x-nonce': s1['X-Nonce'], 'x-signature': s1['X-Signature'] },
        body: JSON.parse(BODY), rawBody: BODY,
      });
      const req2 = mkReq({
        method: METHOD, path: PATH, originalUrl: PATH,
        headers: { 'x-timestamp': s2['X-Timestamp'], 'x-nonce': s2['X-Nonce'], 'x-signature': s2['X-Signature'] },
        body: JSON.parse(BODY), rawBody: BODY,
      });

      expect(run(hmacSignature as Handler, req1, mkRes()).nextCalled).toBe(true);
      expect(run(hmacSignature as Handler, req2, mkRes()).nextCalled).toBe(true);
    });
  });

  describe('配置缺失时的降级策略', () => {
    let originalSecret: string;
    let originalNodeEnv: string;

    beforeAll(() => {
      originalSecret = config.security.hmacSecret;
      originalNodeEnv = config.nodeEnv;
    });

    afterAll(() => {
      config.security.hmacSecret = originalSecret;
      config.nodeEnv = originalNodeEnv;
    });

    it('HMAC_SECRET 未配置 + NODE_ENV=development：应放行（next）', () => {
      config.security.hmacSecret = '';
      config.nodeEnv = 'development';
      const req = mkReq({ method: 'POST', path: '/x', originalUrl: '/x' });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(true);
      expect(res.statusCode).toBe(200);
    });

    it('HMAC_SECRET 未配置 + NODE_ENV=production：应拒绝（fail-closed）', () => {
      config.security.hmacSecret = '';
      config.nodeEnv = 'production';
      const req = mkReq({ method: 'POST', path: '/x', originalUrl: '/x' });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(false);
      expect(res.statusCode).toBe(401);
      expect(res.body.message).toBe('服务端签名校验未就绪');
    });
  });

  describe('签名格式校验', () => {
    it('签名长度不匹配应被拒绝（timing-safe 前的长度检查）', () => {
      const signed = signRequest({ secret: SECRET, method: METHOD, path: PATH, body: BODY });
      const req = mkReq({
        method: METHOD, path: PATH, originalUrl: PATH,
        headers: {
          'x-timestamp': signed['X-Timestamp'],
          'x-nonce': signed['X-Nonce'],
          'x-signature': 'too-short',
        },
        body: JSON.parse(BODY), rawBody: BODY,
      });
      const res = mkRes();
      const { nextCalled } = run(hmacSignature as Handler, req, res);
      expect(nextCalled).toBe(false);
      expect(res.body.message).toBe('签名校验失败');
    });
  });
});