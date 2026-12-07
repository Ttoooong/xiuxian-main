import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { wuxingRealmController } from '../controllers/wuxing-realm.controller';

/**
 * 武侠境界路由（Phase 3.1）
 *
 * 与既有 /realm（修仙境界，健康数据驱动）并存，互不干扰。
 */
const router = Router();

// 全部端点均需登录
router.use(authMiddleware);

/** GET /api/v1/wuxing-realm — 当前境界信息 */
router.get('/', wuxingRealmController.getRealm.bind(wuxingRealmController));

/** GET /api/v1/wuxing-realm/tiers — 全部 15 阶配置 */
router.get('/tiers', wuxingRealmController.getTiers.bind(wuxingRealmController));

/** GET /api/v1/wuxing-realm/history — 突破历史 */
router.get('/history', wuxingRealmController.getHistory.bind(wuxingRealmController));

/** GET /api/v1/wuxing-realm/settle — 结算放置收益并返回境界 */
router.get('/settle', wuxingRealmController.settle.bind(wuxingRealmController));

/** POST /api/v1/wuxing-realm/breakthrough — 突破 */
router.post('/breakthrough', wuxingRealmController.breakthrough.bind(wuxingRealmController));

export default router;
