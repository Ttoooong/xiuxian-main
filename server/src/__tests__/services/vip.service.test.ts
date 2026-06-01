import { initTestDatabase, cleanDatabase, createTestUser } from '../helpers/database';
import db from '../../models/database';
import { VipService } from '../../services/vip.service';

describe('VipService', () => {
  let service: VipService;

  beforeAll(async () => {
    await initTestDatabase();
    service = new VipService();
  });

  afterEach(async () => {
    await cleanDatabase();
  });

  // ===== getVipProducts =====
  describe('getVipProducts', () => {
    it('should return product list with pricing', () => {
      const products = service.getVipProducts();

      expect(products.length).toBe(3);

      const monthly = products.find(p => p.level === 1);
      expect(monthly).toBeDefined();
      expect(monthly!.name).toBe('月卡会员');
      expect(monthly!.price).toBe(30);
      expect(monthly!.duration_days).toBe(30);
      expect(monthly!.benefits).toHaveProperty('qiBonus');

      const quarterly = products.find(p => p.level === 2);
      expect(quarterly).toBeDefined();
      expect(quarterly!.name).toBe('季卡会员');
      expect(quarterly!.price).toBe(80);
      expect(quarterly!.duration_days).toBe(90);

      const yearly = products.find(p => p.level === 3);
      expect(yearly).toBeDefined();
      expect(yearly!.name).toBe('年卡会员');
      expect(yearly!.price).toBe(280);
      expect(yearly!.duration_days).toBe(365);
    });

    it('should include discount info for higher tiers', () => {
      const products = service.getVipProducts();

      const monthly = products.find(p => p.level === 1)!;
      expect(monthly.discount).toBeUndefined();

      const quarterly = products.find(p => p.level === 2)!;
      expect(quarterly.discount).toBe('约88折');

      const yearly = products.find(p => p.level === 3)!;
      expect(yearly.discount).toBe('约77折');
    });
  });

  // ===== getUserVip =====
  describe('getUserVip', () => {
    it('should return default info when no VIP', () => {
      const user = createTestUser();
      const vipInfo = service.getUserVip(user.id);

      expect(vipInfo.level).toBe(0);
      expect(vipInfo.is_valid).toBe(false);
      expect(vipInfo.remaining_days).toBe(0);
      expect(vipInfo.vip_name).toBe('普通用户');
      expect(vipInfo.benefits.qiBonus).toBe(0);
    });

    it('should return VIP info when active', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 1);

      const vipInfo = service.getUserVip(user.id);

      expect(vipInfo.level).toBe(1);
      expect(vipInfo.is_valid).toBe(true);
      expect(vipInfo.remaining_days).toBeGreaterThanOrEqual(29);
      expect(vipInfo.remaining_days).toBeLessThanOrEqual(30);
      expect(vipInfo.vip_name).toBe('月卡会员');
      expect(vipInfo.benefits.qiBonus).toBe(0.1);
    });

    it('should return invalid for expired VIP', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 1);

      // Manually expire the VIP
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      db.run('UPDATE user_vip SET expire_at = ? WHERE user_id = ?', [pastDate, user.id]);

      const vipInfo = service.getUserVip(user.id);
      expect(vipInfo.is_valid).toBe(false);
      expect(vipInfo.remaining_days).toBe(0);
    });
  });

  // ===== purchaseVip =====
  describe('purchaseVip', () => {
    it('should create VIP with correct duration', () => {
      const user = createTestUser();
      const vipInfo = service.purchaseVip(user.id, 1);

      expect(vipInfo.level).toBe(1);
      expect(vipInfo.is_valid).toBe(true);
      expect(vipInfo.remaining_days).toBeGreaterThanOrEqual(29);
      expect(vipInfo.remaining_days).toBeLessThanOrEqual(30);
    });

    it('should create quarterly VIP', () => {
      const user = createTestUser();
      const vipInfo = service.purchaseVip(user.id, 2);

      expect(vipInfo.level).toBe(2);
      expect(vipInfo.remaining_days).toBeGreaterThanOrEqual(89);
      expect(vipInfo.remaining_days).toBeLessThanOrEqual(90);
    });

    it('should create yearly VIP', () => {
      const user = createTestUser();
      const vipInfo = service.purchaseVip(user.id, 3);

      expect(vipInfo.level).toBe(3);
      expect(vipInfo.remaining_days).toBeGreaterThanOrEqual(364);
      expect(vipInfo.remaining_days).toBeLessThanOrEqual(365);
    });

    it('should throw for invalid VIP level', () => {
      const user = createTestUser();
      expect(() => service.purchaseVip(user.id, 0)).toThrow('无效的VIP等级');
      expect(() => service.purchaseVip(user.id, 99)).toThrow('无效的VIP等级');
    });
  });

  // ===== setAutoRenew =====
  describe('setAutoRenew', () => {
    it('should enable auto-renew', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 1);

      const result = service.setAutoRenew(user.id, true);

      expect(result.success).toBe(true);
      expect(result.message).toBe('已开启自动续费');

      const vip = db.get('SELECT auto_renew FROM user_vip WHERE user_id = ?', [user.id]) as { auto_renew: number };
      expect(vip.auto_renew).toBe(1);
    });

    it('should disable auto-renew', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 1);
      service.setAutoRenew(user.id, true);

      const result = service.setAutoRenew(user.id, false);

      expect(result.success).toBe(true);
      expect(result.message).toBe('已关闭自动续费');

      const vip = db.get('SELECT auto_renew FROM user_vip WHERE user_id = ?', [user.id]) as { auto_renew: number };
      expect(vip.auto_renew).toBe(0);
    });

    it('should throw when user has no VIP', () => {
      const user = createTestUser();
      expect(() => service.setAutoRenew(user.id, true)).toThrow('您还不是VIP会员');
    });
  });

  // ===== cancelVip =====
  describe('cancelVip', () => {
    it('should deactivate VIP', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 1);

      const result = service.cancelVip(user.id);

      expect(result.success).toBe(true);
      expect(result.message).toBe('VIP已取消');

      // VIP record should be removed
      const vip = db.get('SELECT * FROM user_vip WHERE user_id = ?', [user.id]);
      expect(vip).toBeUndefined();
    });

    it('should throw when user has no VIP', () => {
      const user = createTestUser();
      expect(() => service.cancelVip(user.id)).toThrow('您还不是VIP会员');
    });
  });

  // ===== getVipBenefits =====
  describe('getVipBenefits', () => {
    it('should return non-VIP benefits for regular user', () => {
      const user = createTestUser();
      const benefits = service.getVipBenefits(user.id);

      expect(benefits.qiBonus).toBe(0);
      expect(benefits.skillSlots).toBe(3);
      expect(benefits.dailyPills).toBe(0);
      expect(benefits.noAds).toBe(false);
      expect(benefits.exclusiveSkills).toBe(false);
    });

    it('should return level 1 benefits for monthly VIP', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 1);

      const benefits = service.getVipBenefits(user.id);

      expect(benefits.qiBonus).toBe(0.1);
      expect(benefits.skillSlots).toBe(5);
      expect(benefits.dailyPills).toBe(1);
      expect(benefits.noAds).toBe(true);
      expect(benefits.exclusiveSkills).toBe(false);
    });

    it('should return level 2 benefits for quarterly VIP', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 2);

      const benefits = service.getVipBenefits(user.id);

      expect(benefits.qiBonus).toBe(0.15);
      expect(benefits.skillSlots).toBe(7);
      expect(benefits.dailyPills).toBe(2);
      expect(benefits.exclusiveSkills).toBe(true);
    });
  });

  // ===== isVip =====
  describe('isVip', () => {
    it('should return false when no VIP', () => {
      const user = createTestUser();
      expect(service.isVip(user.id)).toBe(false);
    });

    it('should return true when active VIP', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 1);

      expect(service.isVip(user.id)).toBe(true);
    });

    it('should return false when VIP is expired', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 1);

      // Manually expire
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      db.run('UPDATE user_vip SET expire_at = ? WHERE user_id = ?', [pastDate, user.id]);

      expect(service.isVip(user.id)).toBe(false);
    });
  });

  // ===== getVipQiBonus =====
  describe('getVipQiBonus', () => {
    it('should return 0 for non-VIP user', () => {
      const user = createTestUser();
      expect(service.getVipQiBonus(user.id)).toBe(0);
    });

    it('should return 0.1 for monthly VIP', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 1);

      expect(service.getVipQiBonus(user.id)).toBe(0.1);
    });

    it('should return 0.15 for quarterly VIP', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 2);

      expect(service.getVipQiBonus(user.id)).toBe(0.15);
    });

    it('should return 0.2 for yearly VIP', () => {
      const user = createTestUser();
      service.purchaseVip(user.id, 3);

      expect(service.getVipQiBonus(user.id)).toBe(0.2);
    });
  });
});
