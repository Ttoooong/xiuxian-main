import { vipRepository, UserVip, VipBenefits, VIP_CONFIG } from '../models/vip.repository';
import { userRepository } from '../models/user.repository';
import { ValidationError, NotFoundError } from '../utils/errors';
import db from '../models/database';
import { auditService } from './audit.service';

export interface VipInfo extends UserVip {
  benefits: VipBenefits;
  is_valid: boolean;
  remaining_days: number;
  vip_name: string;
}

export interface VipProduct {
  level: number;
  name: string;
  price: number;
  duration_days: number;
  benefits: VipBenefits;
  discount?: string;
}

export class VipService {
  // 获取VIP产品列表
  getVipProducts(): VipProduct[] {
    return Object.entries(VIP_CONFIG)
      .filter(([level]) => parseInt(level) > 0)
      .map(([level, config]) => ({
        level: parseInt(level),
        name: config.name,
        price: config.price,
        duration_days: config.duration_days,
        benefits: config.benefits,
        discount: this.calculateDiscount(parseInt(level)),
      }));
  }

  // 计算折扣信息
  private calculateDiscount(level: number): string | undefined {
    if (level === 2) return '约88折';
    if (level === 3) return '约77折';
    return undefined;
  }

  // 获取用户VIP信息
  async getUserVip(userId: string): Promise<VipInfo> {
    const vip = await vipRepository.getUserVip(userId);
    const now = new Date();

    if (!vip) {
      return {
        id: '',
        user_id: userId,
        level: 0,
        expire_at: null,
        auto_renew: 0,
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
        benefits: VIP_CONFIG[0].benefits,
        is_valid: false,
        remaining_days: 0,
        vip_name: VIP_CONFIG[0].name,
      };
    }

    const isValid = await vipRepository.isVipValid(userId);
    const expireAt = vip.expire_at ? new Date(vip.expire_at) : null;
    const remainingDays = isValid && expireAt
      ? Math.max(0, Math.ceil((expireAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)))
      : 0;

    const benefits = await vipRepository.getVipBenefits(userId);

    return {
      ...vip,
      benefits,
      is_valid: isValid,
      remaining_days: remainingDays,
      vip_name: VIP_CONFIG[vip.level]?.name || VIP_CONFIG[0].name,
    };
  }

  // 购买VIP（需通过订单支付流程，此方法仅在支付完成后调用）
  async purchaseVip(userId: string, level: number): Promise<VipInfo> {
    const config = VIP_CONFIG[level];
    if (!config || level === 0) {
      throw new ValidationError('无效的VIP等级');
    }

    await vipRepository.setVip(userId, level, config.duration_days);

    await auditService.log({ userId, action: 'vip.purchase', detail: `购买VIP Lv.${level}` });

    return await this.getUserVip(userId);
  }

  // 设置自动续费
  async setAutoRenew(userId: string, autoRenew: boolean): Promise<{ success: boolean; message: string }> {
    const vip = await vipRepository.getUserVip(userId);
    if (!vip || vip.level === 0) {
      throw new NotFoundError('您还不是VIP会员');
    }

    const success = await vipRepository.setAutoRenew(userId, autoRenew);
    await auditService.log({ userId, action: 'vip.auto_renew', detail: autoRenew ? '开启自动续费' : '关闭自动续费' });

    return {
      success,
      message: autoRenew ? '已开启自动续费' : '已关闭自动续费',
    };
  }

  // 处理自动续费（由 cron 调用）
  async processAutoRenewals(): Promise<number> {
    const now = new Date();
    // 查找未来7天内过期且开启了自动续费的VIP用户
    const weekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const expiringVips = await db.all(
      `SELECT uv.*, u.phone FROM user_vip uv
       JOIN users u ON uv.user_id = u.id
       WHERE uv.auto_renew = 1
         AND uv.expire_at IS NOT NULL
         AND uv.expire_at <= ?
         AND uv.expire_at > ?`,
      [weekLater, now.toISOString()]
    );

    let renewed = 0;
    for (const vip of expiringVips) {
      try {
        const config = VIP_CONFIG[vip.level];
        if (config) {
          // 延长 VIP 有效期（实际项目应触发支付流程）
          await vipRepository.grantVipDays(vip.user_id, config.duration_days);
          await auditService.log({ userId: vip.user_id, action: 'vip.auto_renew', detail: `自动续费 Lv.${vip.level}` });
          renewed++;
        }
      } catch (err: any) {
        console.error(`[VIP] 自动续费失败: user=${vip.user_id}`, err.message);
      }
    }

    return renewed;
  }

  // VIP等级升降（基于累计消费）
  async upgradeVipBySpending(userId: string): Promise<{ upgraded: boolean; currentLevel: number }> {
    const totalSpent = await db.get(
      'SELECT COALESCE(SUM(amount), 0) as total FROM orders WHERE user_id = ? AND status = ?',
      [userId, 'paid']
    ) as { total: number } | undefined;

    const spent = totalSpent?.total || 0;

    // 等级阈值（整数分）
    let targetLevel = 0;
    if (spent >= 28000) targetLevel = 3;  // 280元 = 年卡
    else if (spent >= 8000) targetLevel = 2;  // 80元 = 季卡
    else if (spent >= 3000) targetLevel = 1;  // 30元 = 月卡

    if (targetLevel > 0) {
      const current = await vipRepository.getUserVip(userId);
      if (!current || current.level < targetLevel) {
        const config = VIP_CONFIG[targetLevel];
        if (config) {
          await vipRepository.setVip(userId, targetLevel, config.duration_days);
          return { upgraded: true, currentLevel: targetLevel };
        }
      }
    }

    return { upgraded: false, currentLevel: 0 };
  }

  // 取消VIP
  async cancelVip(userId: string): Promise<{ success: boolean; message: string }> {
    const vip = await vipRepository.getUserVip(userId);
    if (!vip || vip.level === 0) {
      throw new NotFoundError('您还不是VIP会员');
    }

    await vipRepository.cancelVip(userId);

    await auditService.log({ userId, action: 'vip.cancel', detail: '取消VIP' });

    return { success: true, message: 'VIP已取消' };
  }

  // 获取VIP权益
  async getVipBenefits(userId: string): Promise<VipBenefits> {
    return await vipRepository.getVipBenefits(userId);
  }

  // 检查是否是VIP
  async isVip(userId: string): Promise<boolean> {
    return await vipRepository.isVipValid(userId);
  }

  // 获取VIP真气加成
  async getVipQiBonus(userId: string): Promise<number> {
    const benefits = await vipRepository.getVipBenefits(userId);
    return benefits.qiBonus;
  }

  // 获取功法槽位数量
  async getSkillSlots(userId: string): Promise<number> {
    const benefits = await vipRepository.getVipBenefits(userId);
    return benefits.skillSlots;
  }

  // 获取每日免费丹药数量
  async getDailyFreePills(userId: string): Promise<number> {
    const benefits = await vipRepository.getVipBenefits(userId);
    return benefits.dailyPills;
  }
}

export const vipService = new VipService();