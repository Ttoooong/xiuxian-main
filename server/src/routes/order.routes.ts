import { Router } from 'express';
import { orderController } from '../controllers/order.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate } from '../validators';
import { config } from '../config';
import Joi from 'joi';

const createVipOrderSchema = Joi.object({
  level: Joi.number().integer().valid(1, 2, 3).required().messages({
    'number.base': 'VIP等级必须是数字',
    'any.only': 'VIP等级必须是 1、2 或 3',
    'any.required': '请选择VIP等级',
  }),
}).options({ stripUnknown: true });

const router = Router();

// 所有路由都需要认证
router.use(authMiddleware);

router.post('/vip', validate(createVipOrderSchema), orderController.createVipOrder.bind(orderController));
router.get('/', orderController.getUserOrders.bind(orderController));
router.get('/:orderId', orderController.getOrder.bind(orderController));
router.get('/:orderId/status', orderController.getOrderStatus.bind(orderController));

// 支付回环路由：生产环境必须可调用（前端创建订单后调此端点）
// 🔒 T1.5 第二道保险：路由层只在非生产环境挂载，production 下根本不注册此路由
if (config.nodeEnv !== 'production') {
  router.post('/:orderId/pay', orderController.simulatePayment.bind(orderController));
}
router.post('/:orderId/cancel', orderController.cancelOrder.bind(orderController));
router.post('/:orderId/refund', orderController.refundOrder.bind(orderController));

export default router;