import db from '../models/database';
import { v4 as uuidv4 } from 'uuid';
import { getPushProvider } from './push';
import { PushCategory, PushSendRequest, DeviceTokenRecord } from './push/types';
import { ValidationError } from '../utils/errors';

const MAX_PUSH_PER_MINUTE = 10;

export class PushService {
  // 注册设备 token
  async registerDevice(data: {
    userId: string;
    platform: 'ios' | 'android' | 'web';
    deviceToken: string;
  }): Promise<DeviceTokenRecord> {
    // 检查是否已注册
    const existing = await db.get('SELECT id FROM device_tokens WHERE device_token = ?', [data.deviceToken]) as any;
    if (existing) {
      // 更新所属用户
      await db.run(
        'UPDATE device_tokens SET user_id = ?, updated_at = ? WHERE id = ?',
        [data.userId, new Date().toISOString(), existing.id]
      );
      return (await db.get('SELECT * FROM device_tokens WHERE id = ?', [existing.id])) as DeviceTokenRecord;
    }

    const id = uuidv4();
    const now = new Date().toISOString();

    await db.run(
      `INSERT INTO device_tokens (id, user_id, platform, device_token, is_active, push_enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, 1, ?, ?)`,
      [id, data.userId, data.platform, data.deviceToken, now, now]
    );

    return (await db.get('SELECT * FROM device_tokens WHERE id = ?', [id])) as DeviceTokenRecord;
  }

  // 注销设备 token
  async unregisterDevice(deviceToken: string): Promise<void> {
    await db.run('UPDATE device_tokens SET is_active = 0, updated_at = ? WHERE device_token = ?',
      [new Date().toISOString(), deviceToken]);
  }

  // 获取用户设备列表
  async getUserDevices(userId: string): Promise<DeviceTokenRecord[]> {
    return await db.all(
      'SELECT * FROM device_tokens WHERE user_id = ? AND is_active = 1 ORDER BY updated_at DESC',
      [userId]
    ) as DeviceTokenRecord[];
  }

  // 发送推送
  async sendToUser(userId: string, title: string, body: string, data?: Record<string, string>, category: PushCategory = 'notification'): Promise<{ sent: number; failed: number }> {
    const devices = await db.all(
      'SELECT * FROM device_tokens WHERE user_id = ? AND is_active = 1 AND push_enabled = 1',
      [userId]
    ) as DeviceTokenRecord[];

    if (devices.length === 0) return { sent: 0, failed: 0 };

    const provider = getPushProvider();
    let sent = 0;
    let failed = 0;

    for (const device of devices) {
      try {
        const result = await provider.send({
          deviceToken: device.deviceToken,
          title,
          body,
          data,
          category,
        });

        if (result.success) {
          sent++;
          await this.logPush(userId, device.id, title, body, category, provider.name, 'success');
        } else {
          failed++;
          await this.logPush(userId, device.id, title, body, category, provider.name, 'failed', result.error);
        }
      } catch (err: any) {
        failed++;
        await this.logPush(userId, device.id, title, body, category, provider.name, 'failed', err.message);
      }
    }

    return { sent, failed };
  }

  // 发送静默推送
  async sendSilentToUser(userId: string, data: Record<string, string>): Promise<number> {
    const devices = await db.all(
      'SELECT * FROM device_tokens WHERE user_id = ? AND is_active = 1 AND push_enabled = 1',
      [userId]
    ) as DeviceTokenRecord[];

    const provider = getPushProvider();
    let count = 0;

    for (const device of devices) {
      try {
        const result = await provider.sendSilent(device.deviceToken, data);
        if (result.success) count++;
      } catch {
        // 静默推送忽略错误
      }
    }

    return count;
  }

  // 更新推送偏好
  async updatePushPreference(userId: string, deviceTokenId: string, pushEnabled: boolean): Promise<void> {
    await db.run(
      'UPDATE device_tokens SET push_enabled = ?, updated_at = ? WHERE id = ? AND user_id = ?',
      [pushEnabled ? 1 : 0, new Date().toISOString(), deviceTokenId, userId]
    );
  }

  // 记录推送日志
  private async logPush(userId: string, deviceTokenId: string | null, title: string, body: string, category: string, provider: string, status: string, errorMsg?: string): Promise<void> {
    try {
      await db.run(
        `INSERT INTO push_logs (user_id, device_token_id, title, body, category, provider, status, error_msg, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, deviceTokenId, title, body, category, provider, status, errorMsg || null, new Date().toISOString()]
      );
    } catch {
      // 日志不能阻塞主流程
    }
  }
}

export const pushService = new PushService();