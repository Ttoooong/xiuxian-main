import db from '../models/database';
import { v4 as uuidv4 } from 'uuid';
import { ValidationError, NotFoundError, ConflictError } from '../utils/errors';
import { withTransaction } from '../models/database';

export interface Coupon {
  id: string;
  code: string;
  type: string;         // fixed_discount, percent_discount, amount_off, vip_discount
  value: number;        // 满减门槛或折扣值
  min_amount: number;   // 最低使用金额（整数分）
  max_uses: number;     // 总发放量
  used_count: number;
  start_at: string | null;
  end_at: string | null;
  is_active: number;
  created_at: string;
}

export interface UserCoupon {
  id: string;
  user_id: string;
  coupon_id: string;
  used_at: string | null;
  order_id: string | null;
  created_at: string;
}

export interface Promotion {
  id: string;
  name: string;
  description: string;
  type: string;         // vip_discount, first_purchase, holiday
  discount_percent: number;
  start_at: string;
  end_at: string;
  is_active: number;
}

export class CouponService {
  // 创建优惠券
  async createCoupon(data: {
    code: string;
    type: string;
    value: number;
    min_amount?: number;
    max_uses?: number;
    start_at?: string;
    end_at?: string;
  }): Promise<Coupon> {
    const id = uuidv4();
    const now = new Date().toISOString();

    // 检查券码唯一
    const existing = await db.get('SELECT id FROM coupons WHERE code = ?', [data.code]);
    if (existing) {
      throw new ConflictError('优惠券码已存在');
    }

    await db.run(
      `INSERT INTO coupons (id, code, type, value, min_amount, max_uses, used_count, start_at, end_at, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, 1, ?)`,
      [id, data.code, data.type, data.value, data.min_amount || 0, data.max_uses || 0, data.start_at || null, data.end_at || null, now]
    );

    return (await db.get('SELECT * FROM coupons WHERE id = ?', [id])) as Coupon;
  }

  // 领取优惠券
  async claimCoupon(userId: string, couponCode: string): Promise<UserCoupon> {
    const coupon = await db.get('SELECT * FROM coupons WHERE code = ?', [couponCode]) as Coupon | null;
    if (!coupon) {
      throw new NotFoundError('优惠券不存在');
    }

    if (!coupon.is_active) {
      throw new ValidationError('优惠券已失效');
    }

    // 检查有效期
    const now = new Date();
    if (coupon.start_at && new Date(coupon.start_at) > now) {
      throw new ValidationError('优惠券尚未开始');
    }
    if (coupon.end_at && new Date(coupon.end_at) < now) {
      throw new ValidationError('优惠券已过期');
    }

    return await withTransaction(async (tx) => {
      // 检查是否已领取
      const claimed = await tx.get(
        'SELECT id FROM user_coupons WHERE user_id = ? AND coupon_id = ?',
        [userId, coupon.id]
      );
      if (claimed) {
        throw new ConflictError('已领取过此优惠券');
      }

      // 检查发放量
      if (coupon.max_uses > 0 && coupon.used_count >= coupon.max_uses) {
        throw new ValidationError('优惠券已领完');
      }

      const id = uuidv4();
      const now = new Date().toISOString();

      await tx.run(
        `INSERT INTO user_coupons (id, user_id, coupon_id, used_at, order_id, created_at)
         VALUES (?, ?, ?, NULL, NULL, ?)`,
        [id, userId, coupon.id, now]
      );

      // 更新领取计数
      await tx.run(
        'UPDATE coupons SET used_count = used_count + 1 WHERE id = ?',
        [coupon.id]
      );

      return (await tx.get('SELECT * FROM user_coupons WHERE id = ?', [id])) as UserCoupon;
    });
  }

  // 获取用户优惠券
  async getUserCoupons(userId: string): Promise<any[]> {
    const coupons = await db.all(
      `SELECT uc.*, c.code, c.type, c.value, c.min_amount, c.start_at, c.end_at
       FROM user_coupons uc
       JOIN coupons c ON uc.coupon_id = c.id
       WHERE uc.user_id = ? AND uc.used_at IS NULL
       ORDER BY uc.created_at DESC`,
      [userId]
    );
    return coupons;
  }

  // 检查优惠券是否可用
  async validateCoupon(userId: string, userCouponId: string, amount: number): Promise<{ valid: boolean; discount: number; error?: string }> {
    const uc = await db.get(
      `SELECT uc.*, c.type, c.value, c.min_amount, c.start_at, c.end_at, c.is_active
       FROM user_coupons uc
       JOIN coupons c ON uc.coupon_id = c.id
       WHERE uc.id = ? AND uc.user_id = ?`,
      [userCouponId, userId]
    ) as any;

    if (!uc) {
      return { valid: false, discount: 0, error: '优惠券不存在' };
    }

    if (uc.used_at) {
      return { valid: false, discount: 0, error: '优惠券已使用' };
    }

    if (!uc.is_active) {
      return { valid: false, discount: 0, error: '优惠券已失效' };
    }

    const now = new Date();
    if (uc.start_at && new Date(uc.start_at) > now) {
      return { valid: false, discount: 0, error: '优惠券尚未开始' };
    }
    if (uc.end_at && new Date(uc.end_at) < now) {
      return { valid: false, discount: 0, error: '优惠券已过期' };
    }

    if (amount < uc.min_amount) {
      return { valid: false, discount: 0, error: `未达到最低使用金额` };
    }

    let discount = 0;
    switch (uc.type) {
      case 'fixed_discount':
        discount = uc.value;
        break;
      case 'percent_discount':
        discount = Math.round(amount * uc.value / 100);
        break;
      case 'amount_off':
        discount = Math.min(uc.value, amount);
        break;
      default:
        return { valid: false, discount: 0, error: '不支持的优惠券类型' };
    }

    return { valid: true, discount };
  }

  // 使用优惠券
  async useCoupon(userId: string, userCouponId: string, orderId: string): Promise<void> {
    const now = new Date().toISOString();
    const result = await db.run(
      'UPDATE user_coupons SET used_at = ?, order_id = ? WHERE id = ? AND user_id = ? AND used_at IS NULL',
      [now, orderId, userCouponId, userId]
    );
    if (result.changes === 0) {
      throw new ValidationError('优惠券使用失败');
    }
  }

  // 创建营销活动
  async createPromotion(data: {
    name: string;
    description: string;
    type: string;
    discount_percent: number;
    start_at: string;
    end_at: string;
  }): Promise<Promotion> {
    const id = uuidv4();
    await db.run(
      `INSERT INTO promotions (id, name, description, type, discount_percent, start_at, end_at, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [id, data.name, data.description, data.type, data.discount_percent, data.start_at, data.end_at]
    );
    return (await db.get('SELECT * FROM promotions WHERE id = ?', [id])) as Promotion;
  }

  // 获取当前有效营销活动
  async getActivePromotions(): Promise<Promotion[]> {
    const now = new Date().toISOString();
    return await db.all(
      `SELECT * FROM promotions
       WHERE is_active = 1 AND start_at <= ? AND end_at >= ?
       ORDER BY created_at DESC`,
      [now, now]
    ) as Promotion[];
  }
}

export const couponService = new CouponService();