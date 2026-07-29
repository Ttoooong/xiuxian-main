import crypto from 'crypto';
import http2 from 'node:http2';
import { PushProvider, PushSendRequest, PushSendResponse } from './types';
import { config } from '../../config';
import { logger } from '../../utils/logger';

/**
 * APNs (Apple Push Notification service) HTTP/2 — 真接入实现
 *
 * 文档：https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns
 *
 * 关键点：
 * - HTTP/2 + TLS 1.2+（Node 内置 http2 支持）
 * - 签名：ES256 (ECDSA P-256 + SHA-256)
 * - 端点：
 *   - 生产：api.push.apple.com:443
 *   - 沙箱：api.sandbox.push.apple.com:443
 * - 路径：/3/device/{device_token}
 * - JWT：每天最多缓存 1 小时，到期重新签发
 */

interface CachedJwt {
  token: string;
  issuedAt: number;
}

export class ApnsPushProvider implements PushProvider {
  readonly name = 'apns';

  private keyId: string;
  private teamId: string;
  private bundleId: string;
  private production: boolean;
  private privateKeyPem: string | null = null;
  private jwtCache: CachedJwt | null = null;

  constructor() {
    this.keyId = config.push.apns.keyId;
    this.teamId = config.push.apns.teamId;
    this.bundleId = config.push.apns.bundleId;
    this.production = config.push.apns.production;

    const path = config.push.apns.keyPath;
    if (path) {
      try {
        const fs = require('fs') as typeof import('fs');
        this.privateKeyPem = fs.readFileSync(path, 'utf8');
      } catch (err: any) {
        logger.warn(`[APNs] Failed to load key from ${path}: ${err.message}`);
      }
    }
  }

  isConfigured(): boolean {
    return !!(this.keyId && this.teamId && this.bundleId && this.privateKeyPem);
  }

  /** 签发 ES256 JWT（缓存 50 分钟，每天最多 1 小时有效） */
  private getJwt(): string {
    if (this.jwtCache && Date.now() - this.jwtCache.issuedAt < 50 * 60 * 1000) {
      return this.jwtCache.token;
    }
    if (!this.privateKeyPem) throw new Error('APNs: private key missing');

    const header = { alg: 'ES256', kid: this.keyId };
    const payload = { iss: this.teamId, iat: Math.floor(Date.now() / 1000) };

    const encode = (obj: object) => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const signingInput = `${encode(header)}.${encode(payload)}`;

    const sign = crypto.createSign('SHA256');
    sign.update(signingInput);
    sign.end();
    // APNs 要求 ES256 签名是 DER 编码的 ECDSA signature，base64url 编码
    const signature = sign.sign({ key: this.privateKeyPem, dsaEncoding: 'ieee-p1363' }, 'base64url');

    const token = `${signingInput}.${signature}`;
    this.jwtCache = { token, issuedAt: Date.now() };
    return token;
  }

  private get endpoint(): string {
    return this.production ? 'api.push.apple.com' : 'api.sandbox.push.apple.com';
  }

  /** 发送单个推送（HTTP/2 + ES256 JWT） */
  private async sendOne(deviceToken: string, payload: Record<string, any>): Promise<{ ok: boolean; reason?: string; status?: number }> {
    return new Promise((resolve) => {
      const client = http2.connect(`https://${this.endpoint}:443`);
      const req = client.request({
        ':method': 'POST',
        ':path': `/3/device/${encodeURIComponent(deviceToken)}`,
        'authorization': `bearer ${this.getJwt()}`,
        'apns-topic': this.bundleId,
        'apns-push-type': payload['apns-push-type'] || 'alert',
        'content-type': 'application/json',
      });

      let status = 0;
      let reason = '';

      req.on('response', (headers) => {
        status = headers[':status'] || 0;
        if (headers['apns-id']) {
          // apns-id 在响应头，可用于排查
        }
      });

      req.on('data', (chunk) => {
        if (status >= 400) {
          try {
            const parsed = JSON.parse(chunk.toString('utf8'));
            reason = parsed.reason || 'unknown';
          } catch {
            reason = chunk.toString('utf8').slice(0, 200);
          }
        }
      });

      req.on('end', () => {
        client.close();
        if (status === 200) {
          resolve({ ok: true, status });
        } else {
          resolve({ ok: false, reason, status });
        }
      });

      req.on('error', (err) => {
        client.close();
        resolve({ ok: false, reason: err.message });
      });

      req.end(JSON.stringify(payload));
    });
  }

  async send(request: PushSendRequest): Promise<PushSendResponse> {
    if (!this.isConfigured()) {
      return { success: false, error: 'APNs 未配置（请设置 APNS_KEY_ID / APNS_TEAM_ID / APNS_BUNDLE_ID / APNS_KEY_PATH）' };
    }

    const payload: any = {
      'aps': {
        alert: { title: request.title, body: request.body },
        sound: request.sound || 'default',
        badge: request.badge,
      },
      'apns-push-type': 'alert',
    };
    if (request.data && Object.keys(request.data).length > 0) {
      Object.assign(payload, request.data);
    }

    const result = await this.sendOne(request.deviceToken, payload);
    if (result.ok) {
      return { success: true, messageId: `apns_${Date.now()}` };
    }
    logger.error(`[APNs] send failed: status=${result.status} reason=${result.reason}`);
    return { success: false, error: `APNs ${result.status}: ${result.reason}` };
  }

  async sendSilent(deviceToken: string, data: Record<string, string>): Promise<PushSendResponse> {
    if (!this.isConfigured()) {
      return { success: false, error: 'APNs 未配置' };
    }

    // 静默推送：background push，必须 apns-push-type=background + content-available:1
    const payload = {
      'aps': { 'content-available': 1 },
      'apns-push-type': 'background',
      ...data,
    };

    const result = await this.sendOne(deviceToken, payload);
    if (result.ok) {
      return { success: true, messageId: `apns_silent_${Date.now()}` };
    }
    logger.error(`[APNs] sendSilent failed: status=${result.status} reason=${result.reason}`);
    return { success: false, error: `APNs ${result.status}: ${result.reason}` };
  }
}