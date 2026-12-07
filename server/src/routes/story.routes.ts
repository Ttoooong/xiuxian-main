import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { storyController } from '../controllers/story.controller';

/**
 * 剧情路由（Phase 3.3）：60 章主线 + 奇遇
 */
const router = Router();

router.use(authMiddleware);

/** GET /api/v1/story/chapters — 章节列表（含进度） */
router.get('/chapters', storyController.getChapters.bind(storyController));

/** GET /api/v1/story/outline — 剧情大纲 */
router.get('/outline', storyController.getOutline.bind(storyController));

/** GET /api/v1/story/encounters — 奇遇图鉴 */
router.get('/encounters', storyController.getEncounters.bind(storyController));

/** POST /api/v1/story/encounters/trigger — 尝试触发奇遇 */
router.post('/encounters/trigger', storyController.triggerEncounter.bind(storyController));

/** POST /api/v1/story/encounters/:id/choose — 选择奇遇选项 */
router.post('/encounters/:id/choose', storyController.chooseEncounter.bind(storyController));

/** GET /api/v1/story/chapter/:chapterId — 某章剧情节点 */
router.get('/chapter/:chapterId', storyController.getStories.bind(storyController));

/** GET /api/v1/story/chapter/:chapterId/current — 当前应推进的节点 */
router.get('/chapter/:chapterId/current', storyController.getCurrentNode.bind(storyController));

/** POST /api/v1/story/:id/advance — 推进剧情 */
router.post('/:id/advance', storyController.advance.bind(storyController));

export default router;
