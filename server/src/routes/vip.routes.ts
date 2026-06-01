import { Router, Request, Response } from 'express';
import { vipController } from '../controllers/vip.controller';
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth.middleware';

const router = Router();

// VIP产品列表（可选认证）
router.get('/products', optionalAuthMiddleware, vipController.getVipProducts.bind(vipController));

// 需要认证的路由
router.get('/my', authMiddleware, vipController.getMyVip.bind(vipController));

// VIP购买功能暂未开放（需对接真实支付渠道）
router.post('/purchase', (_req: Request, res: Response) => {
  res.json({ code: 501, message: 'VIP购买功能暂未开放，敬请期待', timestamp: Date.now() });
});

router.post('/auto-renew', authMiddleware, vipController.setAutoRenew.bind(vipController));
router.delete('/', authMiddleware, vipController.cancelVip.bind(vipController));
router.get('/benefits', authMiddleware, vipController.getVipBenefits.bind(vipController));

export default router;
