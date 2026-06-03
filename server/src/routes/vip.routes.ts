import { Router } from 'express';
import { vipController } from '../controllers/vip.controller';
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth.middleware';
import { validate, purchaseVipSchema } from '../validators';
import Joi from 'joi';

const autoRenewSchema = Joi.object({
  autoRenew: Joi.boolean().required().messages({
    'boolean.base': 'autoRenew 必须是布尔值',
    'any.required': '缺少 autoRenew 参数',
  }),
}).options({ stripUnknown: true });

const router = Router();

// VIP产品列表（可选认证）
router.get('/products', optionalAuthMiddleware, vipController.getVipProducts.bind(vipController));

// 需要认证的路由
router.get('/my', authMiddleware, vipController.getMyVip.bind(vipController));

// VIP购买 - 仅开发/测试环境可用（生产环境应通过订单支付流程）
import { config } from '../config';
if (config.nodeEnv !== 'production') {
  router.post('/purchase', authMiddleware, validate(purchaseVipSchema), vipController.purchaseVip.bind(vipController));
}

router.post('/auto-renew', authMiddleware, validate(autoRenewSchema), vipController.setAutoRenew.bind(vipController));
router.delete('/', authMiddleware, vipController.cancelVip.bind(vipController));
router.get('/benefits', authMiddleware, vipController.getVipBenefits.bind(vipController));

export default router;
