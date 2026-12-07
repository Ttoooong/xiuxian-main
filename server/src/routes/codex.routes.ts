import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { codexController } from '../controllers/codex.controller';

/**
 * 图鉴路由（Phase 2）：武学图鉴 / 秘籍图鉴 / 战力构成
 */
const router = Router();

router.use(authMiddleware);

/** GET /api/v1/codex/martial-arts — 武学图鉴 */
router.get('/martial-arts', codexController.getMartialCodex.bind(codexController));

/** GET /api/v1/codex/manuals — 秘籍图鉴 */
router.get('/manuals', codexController.getManualCodex.bind(codexController));

/** GET /api/v1/codex/martial-arts/:id — 武学详情 */
router.get('/martial-arts/:id', codexController.getMartialDetail.bind(codexController));

/** GET /api/v1/codex/power — 战力构成 */
router.get('/power', codexController.getPowerBreakdown.bind(codexController));

export default router;
