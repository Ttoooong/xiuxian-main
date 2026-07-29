import db from './database';
import { v4 as uuidv4 } from 'uuid';

export interface UserVip {
  id: string;
  user_id: string;
  level: number; // 0=普通, 1=月卡, 2=季卡, 3=年卡
  expire_at: string | null;
  auto_renew: number;
  created_at: string;
  updated_at: string;
}

export interface VipBenefits {
  qiBonus: number; // 真气加成
  skillSlots: number; // 功法槽位
  dailyPills: number; // 每日免费丹药
  noAds: boolean; // 无广告
  exclusiveSkills: boolean; // 专属功法
  sectBonus: number; // 宗门加成
}

export const VIP_CONFIG: Record<number, { name: string; price: number; duration_days: number; benefits: VipBenefits }> = {
  0: {
    name: '普通用户',
    price: 0,
    duration_days: 0,
    benefits: {
      qiBonus: 0,
      skillSlots: 3,
      dailyPills: 0,
      noAds: false,
      exclusiveSkills: false,
      sectBonus: 0,
    },
  },
  1: {
    name: '月卡会员',
    price: 30,
    duration_days: 30,
    benefits: {
      qiBonus: 0.1,
      skillSlots: 5,
      dailyPills: 1,
      noAds: true,
      exclusiveSkills: false,
      sectBonus: 0.05,
    },
  },
  2: {
    name: '季卡会员',
    price: 80,
    duration_days: 90,
    benefits: {
      qiBonus: 0.15,
      skillSlots: 7,
      dailyPills: 2,
      noAds: true,
      exclusiveSkills: true,
      sectBonus: 0.1,
    },
  },
  3: {
    name: '年卡会员',
    price: 280,
    duration_days: 365,
    benefits: {
      qiBonus: 0.2,
      skillSlots: 10,
      dailyPills: 3,
      noAds: true,
      exclusiveSkills: true,
      sectBonus: 0.15,
    },
  },
};

export class VipRepository {
  // 获取用户VIP信息
  async getUserVip(userId: string): Promise<UserVip | null> {
    return (await db.get('SELECT * FROM user_vip WHERE user_id = ?', [userId])) as UserVip | null;
  }

  // 创建或更新VIP
  async setVip(userId: string, level: number, durationDays: number): Promise<UserVip> {
    const existing = await this.getUserVip(userId);
    const now = new Date();
    const expireAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

    if (existing) {
      // 如果已有VIP，从当前过期时间或现在开始延长
      const currentExpire = existing.expire_at ? new Date(existing.expire_at) : now;
      const baseTime = currentExpire > now ? currentExpire : now;
      const newExpire = new Date(baseTime.getTime() + durationDays * 24 * 60 * 60 * 1000);

      await db.run(
        `UPDATE user_vip SET level = ?, expire_at = ?, updated_at = ? WHERE user_id = ?`,
        [level, newExpire.toISOString(), now.toISOString(), userId]
      );

      return { ...existing, level, expire_at: newExpire.toISOString(), updated_at: now.toISOString() };
    } else {
      const id = uuidv4();
      await db.run(
        `INSERT INTO user_vip (id, user_id, level, expire_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, userId, level, expireAt.toISOString(), now.toISOString(), now.toISOString()]
      );

      return {
        id,
        user_id: userId,
        level,
        expire_at: expireAt.toISOString(),
        auto_renew: 0,
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      };
    }
  }

  // 取消VIP
  async cancelVip(userId: string): Promise<boolean> {
    const result = await db.run('DELETE FROM user_vip WHERE user_id = ?', [userId]);
    return result.changes > 0;
  }

  // 设置自动续费
  async setAutoRenew(userId: string, autoRenew: boolean): Promise<boolean> {
    const result = await db.run(
      'UPDATE user_vip SET auto_renew = ?, updated_at = ? WHERE user_id = ?',
      [autoRenew ? 1 : 0, new Date().toISOString(), userId]
    );
    return result.changes > 0;
  }

  // 检查VIP是否有效
  async isVipValid(userId: string): Promise<boolean> {
    const vip = await this.getUserVip(userId);
    if (!vip || vip.level === 0) return false;
    if (!vip.expire_at) return false;
    return new Date(vip.expire_at) > new Date();
  }

  // 获取VIP等级（如果过期返回0）
  async getVipLevel(userId: string): Promise<number> {
    if (!(await this.isVipValid(userId))) return 0;
    const vip = await this.getUserVip(userId);
    return vip?.level || 0;
  }

  // 获取VIP权益
  async getVipBenefits(userId: string): Promise<VipBenefits> {
    const level = await this.getVipLevel(userId);
    return VIP_CONFIG[level]?.benefits || VIP_CONFIG[0].benefits;
  }

  // 授予VIP天数（延长VIP有效期）
  async grantVipDays(userId: string, days: number): Promise<UserVip> {
    const existing = await this.getUserVip(userId);
    const now = new Date();

    if (!existing || existing.level === 0) {
      // 用户没有VIP，创建一个从现在开始的VIP
      return await this.setVip(userId, 1, days);
    }

    // 用户已有VIP，从当前过期时间或现在开始延长
    const currentExpire = existing.expire_at ? new Date(existing.expire_at) : now;
    const baseTime = currentExpire > now ? currentExpire : now;
    const newExpire = new Date(baseTime.getTime() + days * 24 * 60 * 60 * 1000);

    await db.run(
      `UPDATE user_vip SET expire_at = ?, updated_at = ? WHERE user_id = ?`,
      [newExpire.toISOString(), now.toISOString(), userId]
    );

    return { ...existing, expire_at: newExpire.toISOString(), updated_at: now.toISOString() };
  }

  // 清理过期VIP（仅清理90天前过期的记录，保留近期过期记录以便续费时恢复原等级）
  async cleanExpiredVips(): Promise<void> {
    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    await db.run('DELETE FROM user_vip WHERE expire_at < ?', [cutoff]);
  }
}

export const vipRepository = new VipRepository();