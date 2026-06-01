import { Router, Request, Response } from 'express';
import { orderController } from '../controllers/order.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

// 所有路由都需要认证
router.use(authMiddleware);

router.post('/vip', orderController.createVipOrder.bind(orderController));
router.get('/', orderController.getUserOrders.bind(orderController));
router.get('/:orderId', orderController.getOrder.bind(orderController));

// 支付功能暂未开放（需对接真实支付渠道）
router.post('/:orderId/pay', (_req: Request, res: Response) => {
  res.json({ code: 501, message: '支付功能暂未开放，敬请期待', timestamp: Date.now() });
});

router.post('/:orderId/cancel', orderController.cancelOrder.bind(orderController));

export default router;
