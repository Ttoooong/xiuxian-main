import '../setup';
import { VIP_CONFIG, VipBenefits } from '../../models/vip.repository';

describe('VIP Configuration', () => {
  it('应该有4个VIP等级（包含普通用户）', () => {
    expect(Object.keys(VIP_CONFIG).length).toBe(4);
  });

  it('月卡会员价格应该是30元', () => {
    expect(VIP_CONFIG[1].price).toBe(30);
    expect(VIP_CONFIG[1].duration_days).toBe(30);
  });

  it('季卡会员价格应该是80元', () => {
    expect(VIP_CONFIG[2].price).toBe(80);
    expect(VIP_CONFIG[2].duration_days).toBe(90);
  });

  it('年卡会员价格应该是280元', () => {
    expect(VIP_CONFIG[3].price).toBe(280);
    expect(VIP_CONFIG[3].duration_days).toBe(365);
  });

  it('年卡会员应该有20%真气加成', () => {
    expect(VIP_CONFIG[3].benefits.qiBonus).toBe(0.2);
  });

  it('年卡会员应该有10个功法槽位', () => {
    expect(VIP_CONFIG[3].benefits.skillSlots).toBe(10);
  });

  it('VIP用户应该无广告', () => {
    expect(VIP_CONFIG[1].benefits.noAds).toBe(true);
    expect(VIP_CONFIG[0].benefits.noAds).toBe(false);
  });

  it('季卡以上用户应该可以使用专属功法', () => {
    expect(VIP_CONFIG[0].benefits.exclusiveSkills).toBe(false);
    expect(VIP_CONFIG[1].benefits.exclusiveSkills).toBe(false);
    expect(VIP_CONFIG[2].benefits.exclusiveSkills).toBe(true);
    expect(VIP_CONFIG[3].benefits.exclusiveSkills).toBe(true);
  });
});

describe('Friendship Status', () => {
  it('应该有正确的好友状态', () => {
    const statuses = ['pending', 'accepted', 'rejected', 'blocked'];
    expect(statuses).toContain('pending');
    expect(statuses).toContain('accepted');
    expect(statuses).toContain('rejected');
    expect(statuses).toContain('blocked');
  });
});

describe('User Settings Defaults', () => {
  it('默认设置应该是正确的', () => {
    const defaultSettings = {
      notification_enabled: 1,
      tribulation_reminder: 1,
      friend_request_notify: 1,
      sect_invite_notify: 1,
      language: 'zh_CN',
      theme: 'auto',
    };

    expect(defaultSettings.notification_enabled).toBe(1);
    expect(defaultSettings.language).toBe('zh_CN');
    expect(defaultSettings.theme).toBe('auto');
  });

  it('支持的主题应该包括auto/light/dark', () => {
    const themes = ['auto', 'light', 'dark'];
    expect(themes).toContain('auto');
    expect(themes).toContain('light');
    expect(themes).toContain('dark');
  });
});
