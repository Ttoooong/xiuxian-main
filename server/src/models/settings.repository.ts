import db from './database';
import { v4 as uuidv4 } from 'uuid';

export interface UserSettings {
  id: string;
  user_id: string;
  notification_enabled: number;
  tribulation_reminder: number;
  friend_request_notify: number;
  sect_invite_notify: number;
  marketing_push: number;
  language: string;
  theme: string;
  onboarding_completed: number;
  dnd_enabled: number;
  dnd_start_time: string | null;
  dnd_end_time: string | null;
  created_at: string;
  updated_at: string;
}

export interface UpdateSettingsData {
  notification_enabled?: number;
  tribulation_reminder?: number;
  friend_request_notify?: number;
  sect_invite_notify?: number;
  marketing_push?: number;
  language?: string;
  theme?: string;
  onboarding_completed?: number;
}

export class SettingsRepository {
  // 获取用户设置
  async getUserSettings(userId: string): Promise<UserSettings> {
    let settings = await this.findById(userId);
    if (!settings) {
      settings = await this.createDefault(userId);
    }
    return settings;
  }

  // 根据用户ID查找设置
  async findById(userId: string): Promise<UserSettings | null> {
    return (await db.get('SELECT * FROM user_settings WHERE user_id = ?', [userId])) as UserSettings | null;
  }

  // 创建默认设置
  async createDefault(userId: string): Promise<UserSettings> {
    const id = uuidv4();
    const now = new Date().toISOString();

    await db.run(
      `INSERT INTO user_settings (id, user_id, notification_enabled, tribulation_reminder, friend_request_notify, sect_invite_notify, marketing_push, language, theme, onboarding_completed, created_at, updated_at)
       VALUES (?, ?, 1, 1, 1, 1, 1, 'zh_CN', 'auto', 0, ?, ?)`,
      [id, userId, now, now]
    );

    return {
      id,
      user_id: userId,
      notification_enabled: 1,
      tribulation_reminder: 1,
      friend_request_notify: 1,
      sect_invite_notify: 1,
      marketing_push: 1,
      language: 'zh_CN',
      theme: 'auto',
      onboarding_completed: 0,
      dnd_enabled: 0,
      dnd_start_time: null,
      dnd_end_time: null,
      created_at: now,
      updated_at: now,
    };
  }

  // 更新设置
  async updateSettings(userId: string, data: UpdateSettingsData): Promise<UserSettings> {
    const fields: string[] = [];
    const values: any[] = [];

    if (data.notification_enabled !== undefined) {
      fields.push('notification_enabled = ?');
      values.push(data.notification_enabled);
    }
    if (data.tribulation_reminder !== undefined) {
      fields.push('tribulation_reminder = ?');
      values.push(data.tribulation_reminder);
    }
    if (data.friend_request_notify !== undefined) {
      fields.push('friend_request_notify = ?');
      values.push(data.friend_request_notify);
    }
    if (data.sect_invite_notify !== undefined) {
      fields.push('sect_invite_notify = ?');
      values.push(data.sect_invite_notify);
    }
    if (data.marketing_push !== undefined) {
      fields.push('marketing_push = ?');
      values.push(data.marketing_push);
    }
    if (data.language !== undefined) {
      fields.push('language = ?');
      values.push(data.language);
    }
    if (data.theme !== undefined) {
      fields.push('theme = ?');
      values.push(data.theme);
    }
    if (data.onboarding_completed !== undefined) {
      fields.push('onboarding_completed = ?');
      values.push(data.onboarding_completed);
    }

    if (fields.length === 0) return await this.getUserSettings(userId);

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(userId);

    await db.run(`UPDATE user_settings SET ${fields.join(', ')} WHERE user_id = ?`, values);

    return await this.getUserSettings(userId);
  }

  // 重置为默认设置
  async resetToDefault(userId: string): Promise<UserSettings> {
    await db.run(
      `UPDATE user_settings SET
         notification_enabled = 1,
         tribulation_reminder = 1,
         friend_request_notify = 1,
         sect_invite_notify = 1,
         marketing_push = 1,
         language = 'zh_CN',
         theme = 'auto',
         onboarding_completed = 0,
         updated_at = ?
       WHERE user_id = ?`,
      [new Date().toISOString(), userId]
    );

    return await this.getUserSettings(userId);
  }
}

export const settingsRepository = new SettingsRepository();