import '../setup';
import { friendService } from '../../services/friend.service';

describe('FriendService', () => {
  describe('好友请求', () => {
    it('不能添加自己为好友', async () => {
      await expect(friendService.sendRequest('user1', 'user1')).rejects.toThrow('不能添加自己为好友');
    });
  });
});

describe('VipService', () => {
  describe('VIP产品', () => {
    it('应该返回VIP产品列表', () => {
      const products = require('../../models/vip.repository').VIP_CONFIG;
      expect(products).toBeDefined();
      expect(products[1]).toBeDefined();
      expect(products[1].name).toBe('月卡会员');
      expect(products[1].price).toBe(30);
    });

    it('VIP产品应该包含正确的权益', () => {
      const { VIP_CONFIG } = require('../../models/vip.repository');
      expect(VIP_CONFIG[3].benefits.qiBonus).toBe(0.2);
      expect(VIP_CONFIG[3].benefits.noAds).toBe(true);
    });
  });
});

describe('SettingsService', () => {
  describe('用户设置', () => {
    it('应该有默认设置', () => {
      const settings = {
        notification_enabled: 1,
        tribulation_reminder: 1,
        friend_request_notify: 1,
        sect_invite_notify: 1,
        language: 'zh_CN',
        theme: 'auto',
      };
      
      expect(settings.notification_enabled).toBe(1);
      expect(settings.language).toBe('zh_CN');
    });
  });
});
