import { Router } from 'express';
import { pillController } from '../controllers/pill.controller';
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth.middleware';
import { validate, buyPillSchema } from '../validators';

const router = Router();

// 需要认证的路由
router.get('/my', authMiddleware, pillController.getMyPills.bind(pillController));
router.get('/effects', authMiddleware, pillController.getActiveEffects.bind(pillController));
router.post('/:pillId/buy', authMiddleware, validate(buyPillSchema), pillController.buyPill.bind(pillController));
router.post('/:pillId/use', authMiddleware, pillController.usePill.bind(pillController));

// 可选认证（支持游客查看）
router.get('/', optionalAuthMiddleware, pillController.getPillShop.bind(pillController));
router.get('/:pillId', optionalAuthMiddleware, pillController.getPillDetail.bind(pillController));

export default router;
