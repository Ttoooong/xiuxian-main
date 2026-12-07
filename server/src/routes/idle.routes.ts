import { Router } from 'express';
import { idleController } from '../controllers/idle.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

// 全部需要认证
router.get('/status', authMiddleware, idleController.getStatus.bind(idleController));
router.post('/settle', authMiddleware, idleController.settle.bind(idleController));
router.get('/maps', authMiddleware, idleController.getMaps.bind(idleController));
router.post('/dungeon/:dungeonId/enter', authMiddleware, idleController.enterDungeon.bind(idleController));
router.get('/martial-arts', authMiddleware, idleController.getMyMartialArts.bind(idleController));
router.post('/martial-arts/:skillId/train', authMiddleware, idleController.train.bind(idleController));
router.get('/manuals', authMiddleware, idleController.getMyManuals.bind(idleController));
router.post('/manuals/:manualId/use', authMiddleware, idleController.useManual.bind(idleController));

export default router;
