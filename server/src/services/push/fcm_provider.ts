import crypto from 'crypto';
import axios, { AxiosError } from 'axios';
import { PushProvider, PushSendRequest, PushSendResponse } from './types';
import { config } from '../../config';
import { logger } from '../../utils/logger';

/**
 * FCM (Firebase Cloud Messaging) HTTP v1 API — 真接入实现
 *
 * 文档：https://firebase.google.com/docs/reference/fcm/rest
 *
 * 流程：
 * 1. 用 service account JSON 创建 RS256 JWT
 * 2. JWT → POST https://oauth2.googleapis.com/token → access_token
 * 3. POST https://fcm.googleapis.com/v1/projects/{project_id}/messages:send
 *
 * 凭证：FCM_CREDENTIALS_PATH 或 FCM_CREDENTIALS_JSON（base64 编码）
 *
 * 降级：未配置时返回 success=false。
 */

interface ServiceAccount {
  type: string;
  project_id: string;
  private_key_id: string;
  private_key: string;
  client_email: string;
  token_uri: string;
}

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

export class FcmPushProvider implements PushProvider {
  readonly name = 'fcm';
  private serviceAccount: ServiceAccount | null = null;
  private tokenCache: CachedToken | null = null;

  constructor() {
    const json = config.push.fcm.credentialsJson;
    const path = config.push.fcm.credentialsPath;
    try {
      if (json) {
        const decoded = Buffer.from(json, 'base64').toString('utf8');
        this.serviceAccount = JSON.parse(decoded);
      } else if (path) {
        const fs = require('fs') as typeof import('fs');
        const raw = fs.readFileSync(path, 'utf8');
        this.serviceAccount = JSON.parse(raw);
      }
    } catch (err: any) {
      logger.error(`[FCM] Failed to load service account: ${err.message}`);
    }
  }

  isConfigured(): boolean {
    return !!this.serviceAccount;
  }

  /** 用 service account private key 创建 RS256 JWT */
  private createJwt(): string {
    if (!this.serviceAccount) throw new Error('FCM: service account not loaded');

    const now = Math.floor(Date.now() / 1000);
    const header = {
      alg: 'RS256',
      typ: 'JWT',
      kid: this.serviceAccount.private_key_id,
    };
    const payload = {
      iss: this.serviceAccount.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: this.serviceAccount.token_uri,
      iat: now,
      exp: now + 3600, // 1 小时
    };

    const encode = (obj: object) => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const signingInput = `${encode(header)}.${encode(payload)}`;

    const sign = crypto.createSign('RSA-SHA256');
    sign.update(signingInput);
    sign.end();
    const signature = sign.sign(this.serviceAccount.private_key, 'base64url');

    return `${signingInput}.${signature}`;
  }

  /** 拿 access_token（带缓存，剩余有效期 < 5 分钟时刷新） */
  private async getAccessToken(): Promise<string> {
    if (this.tokenCache && this.tokenCache.expiresAt - Date.now() > 5 * 60 * 1000) {
      return this.tokenCache.accessToken;
    }

    if (!this.serviceAccount) throw new Error('FCM: service account not loaded');
    const jwt = this.createJwt();

    try {
      const res = await axios.post(
        this.serviceAccount.token_uri,
        new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion: jwt,
        }),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          timeout: 10000,
        }
      );
      const data = res.data as { access_token: string; expires_in: number };
      this.tokenCache = {
        accessToken: data.access_token,
        expiresAt: Date.now() + data.expires_in * 1000,
      };
      return data.access_token;
    } catch (err) {
      const axErr = err as AxiosError<any>;
      const msg = axErr.response?.data?.error_description || axErr.message;
      throw new Error(`FCM token exchange failed: ${msg}`);
    }
  }

  async send(request: PushSendRequest): Promise<PushSendResponse> {
    if (!this.isConfigured() || !this.serviceAccount) {
      return { success: false, error: 'FCM 未配置（请设置 FCM_CREDENTIALS_PATH 或 FCM_CREDENTIALS_JSON）' };
    }

    try {
      const token = await this.getAccessToken();
      const url = `https://fcm.googleapis.com/v1/projects/${this.serviceAccount.project_id}/messages:send`;

      const message: any = {
        token: request.deviceToken,
        notification: {
          title: request.title,
          body: request.body,
        },
        data: request.data || {},
        android: {
          priority: request.priority === 'high' ? 'HIGH' : 'NORMAL',
          notification: {
            sound: request.sound || 'default',
          },
        },
        apns: {
          payload: {
            aps: {
              badge: request.badge,
              sound: request.sound || 'default',
              'content-available': request.category === 'system' ? 1 : 0,
            },
          },
        },
      };

      const res = await axios.post(url, { message }, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });

      return { success: true, messageId: (res.data as { name?: string }).name || `fcm_${Date.now()}` };
    } catch (err) {
      const axErr = err as AxiosError<any>;
      const status = axErr.response?.status;
      const data = axErr.response?.data as any;
      // FCM 常见错误：UNREGISTERED（设备 token 失效，应清理）、INVALID_ARGUMENT
      const msg = data?.error?.message || axErr.message;
      logger.error(`[FCM] send failed: status=${status} ${msg}`);

      // 失效 token 应自动标记为非活跃
      if (data?.error?.details?.[0]?.errorCode === 'UNREGISTERED') {
        logger.warn(`[FCM] token ${request.deviceToken.slice(0, 10)}... is unregistered, should be cleaned up`);
      }
      return { success: false, error: msg };
    }
  }

  async sendSilent(deviceToken: string, data: Record<string, string>): Promise<PushSendResponse> {
    if (!this.isConfigured() || !this.serviceAccount) {
      return { success: false, error: 'FCM 未配置' };
    }

    try {
      const token = await this.getAccessToken();
      const url = `https://fcm.googleapis.com/v1/projects/${this.serviceAccount.project_id}/messages:send`;

      // data-only message: 不带 notification 字段，前台收不到通知但可触发业务逻辑
      const message = {
        token: deviceToken,
        data,
        android: { priority: 'NORMAL' as const },
        apns: {
          payload: { aps: { 'content-available': 1 } },
          headers: { 'apns-priority': '5' },
        },
      };

      const res = await axios.post(url, { message }, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });
      return { success: true, messageId: (res.data as { name?: string }).name || `fcm_silent_${Date.now()}` };
    } catch (err) {
      const axErr = err as AxiosError<any>;
      const msg = axErr.response?.data?.error?.message || axErr.message;
      logger.error(`[FCM] sendSilent failed: ${msg}`);
      return { success: false, error: msg };
    }
  }
}