import { settingsRepository, UserSettings, UpdateSettingsData } from '../models/settings.repository';

export class SettingsService {
  // 获取用户设置
  getUserSettings(userId: string): UserSettings {
    return settingsRepository.getUserSettings(userId);
  }

  // 更新用户设置
  updateSettings(userId: string, data: UpdateSettingsData): UserSettings {
    return settingsRepository.updateSettings(userId, data);
  }

  // 重置为默认设置
  resetToDefault(userId: string): { settings: UserSettings; message: string } {
    const settings = settingsRepository.resetToDefault(userId);
    return { settings, message: '设置已重置为默认值' };
  }

  // 检查是否允许天劫提醒
  shouldNotifyTribulation(userId: string): boolean {
    const settings = settingsRepository.getUserSettings(userId);
    return settings.notification_enabled === 1 && settings.tribulation_reminder === 1;
  }

  // 检查是否允许好友请求通知
  shouldNotifyFriendRequest(userId: string): boolean {
    const settings = settingsRepository.getUserSettings(userId);
    return settings.notification_enabled === 1 && settings.friend_request_notify === 1;
  }

  // 检查是否允许宗门邀请通知
  shouldNotifySectInvite(userId: string): boolean {
    const settings = settingsRepository.getUserSettings(userId);
    return settings.notification_enabled === 1 && settings.sect_invite_notify === 1;
  }
}

export const settingsService = new SettingsService();
