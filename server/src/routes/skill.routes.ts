import { Router } from 'express';
import { skillController } from '../controllers/skill.controller';
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth.middleware';

const router = Router();

// 需要认证的路由
router.get('/shop', authMiddleware, skillController.getSkillShop.bind(skillController));
router.get('/my', authMiddleware, skillController.getMySkills.bind(skillController));
router.post('/:skillId/learn', authMiddleware, skillController.learnSkill.bind(skillController));
router.post('/:skillId/upgrade', authMiddleware, skillController.upgradeSkill.bind(skillController));
router.get('/bonuses', authMiddleware, skillController.getQiBonuses.bind(skillController));

// 可选认证（支持游客查看）
router.get('/:skillId', optionalAuthMiddleware, skillController.getSkillDetail.bind(skillController));

export default router;
