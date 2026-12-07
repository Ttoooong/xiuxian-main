import { Router } from 'express';
import { codexController } from '../controllers/codex.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

// 全部需要认证
router.get('/martial-arts', authMiddleware, codexController.getMartialArts.bind(codexController));
router.get('/martial-arts/:skillId', authMiddleware, codexController.getMartialDetail.bind(codexController));
router.get('/manuals', authMiddleware, codexController.getManuals.bind(codexController));
router.get('/power-breakdown', authMiddleware, codexController.getPowerBreakdown.bind(codexController));

export default router;
