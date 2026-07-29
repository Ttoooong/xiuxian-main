import { settingsRepository, UserSettings, UpdateSettingsData } from '../models/settings.repository';

export class SettingsService {
  // 获取用户设置
  async getUserSettings(userId: string): Promise<UserSettings> {
    return await settingsRepository.getUserSettings(userId);
  }

  // 更新用户设置
  async updateSettings(userId: string, data: UpdateSettingsData): Promise<UserSettings> {
    return await settingsRepository.updateSettings(userId, data);
  }

  // 重置为默认设置
  async resetToDefault(userId: string): Promise<{ settings: UserSettings; message: string }> {
    const settings = await settingsRepository.resetToDefault(userId);
    return { settings, message: '设置已重置为默认值' };
  }

  // 检查是否允许天劫提醒
  async shouldNotifyTribulation(userId: string): Promise<boolean> {
    const settings = await settingsRepository.getUserSettings(userId);
    return settings.notification_enabled === 1 && settings.tribulation_reminder === 1;
  }

  // 检查是否允许好友请求通知
  async shouldNotifyFriendRequest(userId: string): Promise<boolean> {
    const settings = await settingsRepository.getUserSettings(userId);
    return settings.notification_enabled === 1 && settings.friend_request_notify === 1;
  }

  // 检查是否允许宗门邀请通知
  async shouldNotifySectInvite(userId: string): Promise<boolean> {
    const settings = await settingsRepository.getUserSettings(userId);
    return settings.notification_enabled === 1 && settings.sect_invite_notify === 1;
  }

  // 检查是否允许营销推送（T5.5：独立于系统通知总开关，营销类需单独授权）
  async shouldSendMarketing(userId: string): Promise<boolean> {
    const settings = await settingsRepository.getUserSettings(userId);
    return settings.notification_enabled === 1 && settings.marketing_push === 1;
  }
}

export const settingsService = new SettingsService();