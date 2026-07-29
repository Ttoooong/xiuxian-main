import axios from 'axios';
import { PushProvider, PushSendRequest, PushSendResponse } from './types';
import { config } from '../../config';
import { logger } from '../../utils/logger';

/**
 * JPush (极光推送) — 真接入实现
 *
 * 文档：https://docs.jiguang.cn/jpush/server/push/rest_api_v3_push/
 *
 * 接口：POST https://api.jpush.cn/v3/push
 * 认证：HTTP Basic Auth，appKey:masterSecret base64
 *
 * 降级：未配置时返回 success=false。
 */
export class JPushProvider implements PushProvider {
  readonly name = 'jpush';

  private appKey: string;
  private masterSecret: string;
  private apnsProduction: boolean;
  private basicAuth: string;

  constructor() {
    this.appKey = config.push.jpush.appKey;
    this.masterSecret = config.push.jpush.masterSecret;
    this.apnsProduction = config.push.jpush.apnsProduction;
    this.basicAuth = Buffer.from(`${this.appKey}:${this.masterSecret}`).toString('base64');
  }

  isConfigured(): boolean {
    return !!(this.appKey && this.masterSecret);
  }

  async send(request: PushSendRequest): Promise<PushSendResponse> {
    if (!this.isConfigured()) {
      return { success: false, error: 'JPush 未配置（请设置 JPUSH_APP_KEY / JPUSH_MASTER_SECRET）' };
    }

    const payload: any = {
      platform: 'all', // 'all' / 'ios' / 'android'
      audience: { registration_id: [request.deviceToken] },
      notification: {
        alert: request.title ? `${request.title}\n${request.body}` : request.body,
        title: request.title,
        android: {
          priority: request.priority === 'high' ? 2 : 0,
        },
        ios: {
          sound: request.sound || 'default',
          badge: request.badge ? String(request.badge) : '+1',
          // apns_production: true = 生产推送，false = 开发推送
          ...(this.apnsProduction ? { apns_production: true } : {}),
        },
      },
      options: {
        time_to_live: 86400,
        apns_production: this.apnsProduction,
      },
    };
    if (request.data && Object.keys(request.data).length > 0) {
      payload.message = {
        msg_content: request.body || '',
        extras: request.data,
      };
    }

    try {
      const res = await axios.post('https://api.jpush.cn/v3/push', payload, {
        headers: {
          'Authorization': `Basic ${this.basicAuth}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });
      const data = res.data as { msg_id?: string; error?: { code: number; message: string } };
      if (data.error) {
        logger.error(`[JPush] send failed: code=${data.error.code} message=${data.error.message}`);
        return { success: false, error: `${data.error.code}: ${data.error.message}` };
      }
      return { success: true, messageId: data.msg_id || `jpush_${Date.now()}` };
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message;
      logger.error(`[JPush] send error: ${msg}`);
      return { success: false, error: msg };
    }
  }

  async sendSilent(deviceToken: string, data: Record<string, string>): Promise<PushSendResponse> {
    if (!this.isConfigured()) {
      return { success: false, error: 'JPush 未配置' };
    }

    // JPush 静默推送：notification.alert 留空，用 message.extras 传业务数据
    const payload = {
      platform: 'all',
      audience: { registration_id: [deviceToken] },
      notification: {
        android: { priority: 0 },
        ios: { sound: 'default', content_available: true },
      },
      message: {
        msg_content: 'silent',
        extras: data,
      },
      options: { time_to_live: 86400, apns_production: this.apnsProduction },
    };

    try {
      const res = await axios.post('https://api.jpush.cn/v3/push', payload, {
        headers: {
          'Authorization': `Basic ${this.basicAuth}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });
      const result = res.data as { msg_id?: string; error?: { message: string } };
      if (result.error) {
        return { success: false, error: result.error.message };
      }
      return { success: true, messageId: result.msg_id || `jpush_silent_${Date.now()}` };
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message;
      return { success: false, error: msg };
    }
  }
}