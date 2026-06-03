import { vipRepository, UserVip, VipBenefits, VIP_CONFIG } from '../models/vip.repository';
import { userRepository } from '../models/user.repository';
import { ValidationError, NotFoundError } from '../utils/errors';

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
  getUserVip(userId: string): VipInfo {
    const vip = vipRepository.getUserVip(userId);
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

    const isValid = vipRepository.isVipValid(userId);
    const expireAt = vip.expire_at ? new Date(vip.expire_at) : null;
    const remainingDays = isValid && expireAt
      ? Math.max(0, Math.ceil((expireAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)))
      : 0;

    return {
      ...vip,
      benefits: vipRepository.getVipBenefits(userId),
      is_valid: isValid,
      remaining_days: remainingDays,
      vip_name: VIP_CONFIG[vip.level]?.name || VIP_CONFIG[0].name,
    };
  }

  // 购买VIP（需通过订单支付流程，此方法仅在支付完成后调用）
  purchaseVip(userId: string, level: number): VipInfo {
    const config = VIP_CONFIG[level];
    if (!config || level === 0) {
      throw new ValidationError('无效的VIP等级');
    }

    vipRepository.setVip(userId, level, config.duration_days);

    return this.getUserVip(userId);
  }

  // 设置自动续费
  setAutoRenew(userId: string, autoRenew: boolean): { success: boolean; message: string } {
    const vip = vipRepository.getUserVip(userId);
    if (!vip || vip.level === 0) {
      throw new NotFoundError('您还不是VIP会员');
    }

    const success = vipRepository.setAutoRenew(userId, autoRenew);
    return {
      success,
      message: autoRenew ? '已开启自动续费' : '已关闭自动续费',
    };
  }

  // 取消VIP
  cancelVip(userId: string): { success: boolean; message: string } {
    const vip = vipRepository.getUserVip(userId);
    if (!vip || vip.level === 0) {
      throw new NotFoundError('您还不是VIP会员');
    }

    vipRepository.cancelVip(userId);
    return { success: true, message: 'VIP已取消' };
  }

  // 获取VIP权益
  getVipBenefits(userId: string): VipBenefits {
    return vipRepository.getVipBenefits(userId);
  }

  // 检查是否是VIP
  isVip(userId: string): boolean {
    return vipRepository.isVipValid(userId);
  }

  // 获取VIP真气加成
  getVipQiBonus(userId: string): number {
    const benefits = vipRepository.getVipBenefits(userId);
    return benefits.qiBonus;
  }

  // 获取功法槽位数量
  getSkillSlots(userId: string): number {
    const benefits = vipRepository.getVipBenefits(userId);
    return benefits.skillSlots;
  }

  // 获取每日免费丹药数量
  getDailyFreePills(userId: string): number {
    const benefits = vipRepository.getVipBenefits(userId);
    return benefits.dailyPills;
  }
}

export const vipService = new VipService();
