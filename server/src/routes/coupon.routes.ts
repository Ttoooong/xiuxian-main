import { Router } from 'express';
import { couponService } from '../services/coupon.service';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate } from '../validators';
import Joi from 'joi';

const claimCouponSchema = Joi.object({
  code: Joi.string().required().messages({
    'string.empty': '请输入优惠券码',
    'any.required': '请输入优惠券码',
  }),
}).options({ stripUnknown: true });

const createCouponSchema = Joi.object({
  code: Joi.string().required(),
  type: Joi.string().valid('fixed_discount', 'percent_discount', 'amount_off').required(),
  value: Joi.number().integer().min(1).required(),
  min_amount: Joi.number().integer().min(0).default(0),
  max_uses: Joi.number().integer().min(0).default(0),
  start_at: Joi.date().iso().allow(null),
  end_at: Joi.date().iso().allow(null),
}).options({ stripUnknown: true });

const router = Router();

router.use(authMiddleware);

// 领取优惠券
router.post('/claim', validate(claimCouponSchema), async (req, res) => {
  const userId = req.userId!;
  const { code } = req.body;

  const coupon = await couponService.claimCoupon(userId, code);

  res.status(201).json({
    code: 0,
    message: '领取成功',
    data: coupon,
    timestamp: Date.now(),
  });
});

// 获取用户优惠券
router.get('/', async (req, res) => {
  const userId = req.userId!;

  const coupons = await couponService.getUserCoupons(userId);

  res.json({
    code: 0,
    message: 'success',
    data: coupons,
    timestamp: Date.now(),
  });
});

// 验证优惠券
router.post('/validate', async (req, res) => {
  const userId = req.userId!;
  const { couponId: userCouponId, amount } = req.body;

  const result = await couponService.validateCoupon(userId, userCouponId, amount);

  res.json({
    code: result.valid ? 0 : 1,
    message: result.error || '优惠券可用',
    data: result,
    timestamp: Date.now(),
  });
});

// 管理：创建优惠券
router.post('/admin/create', validate(createCouponSchema), async (req, res) => {
  const coupon = await couponService.createCoupon(req.body);

  res.status(201).json({
    code: 0,
    message: '创建成功',
    data: coupon,
    timestamp: Date.now(),
  });
});

// 获取当前营销活动（公开）
router.get('/promotions', async (req, res) => {
  const promotions = await couponService.getActivePromotions();

  res.json({
    code: 0,
    message: 'success',
    data: promotions,
    timestamp: Date.now(),
  });
});

export default router;