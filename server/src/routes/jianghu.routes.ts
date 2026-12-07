import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { jianghuController } from '../controllers/jianghu.controller';

/**
 * 江湖路由（Phase 1）：放置结算 / 副本 / 武学 / 秘籍
 */
const router = Router();

router.use(authMiddleware);

/** GET /api/v1/jianghu/status — 江湖总状态 */
router.get('/status', jianghuController.getStatus.bind(jianghuController));

/** POST /api/v1/jianghu/settle — 结算放置收益 */
router.post('/settle', jianghuController.settle.bind(jianghuController));

/** GET /api/v1/jianghu/maps — 地图与副本 */
router.get('/maps', jianghuController.getMaps.bind(jianghuController));

/** POST /api/v1/jianghu/dungeon/:id — 进入副本 */
router.post('/dungeon/:id', jianghuController.enterDungeon.bind(jianghuController));

/** GET /api/v1/jianghu/martial-arts — 我已习得的武学 */
router.get('/martial-arts', jianghuController.getMyMartialArts.bind(jianghuController));

/** POST /api/v1/jianghu/martial-arts/:id/train — 修炼武学 */
router.post('/martial-arts/:id/train', jianghuController.train.bind(jianghuController));

/** GET /api/v1/jianghu/manuals — 我拥有的秘籍 */
router.get('/manuals', jianghuController.getMyManuals.bind(jianghuController));

/** POST /api/v1/jianghu/manuals/:id/use — 使用秘籍 */
router.post('/manuals/:id/use', jianghuController.useManual.bind(jianghuController));

export default router;
