import { Router } from 'express';
import { healthController } from '../controllers/health.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate, healthDataSchema, meditationSchema } from '../validators';

const router = Router();

// 所有路由都需要认证
router.use(authMiddleware);

router.post('/sync', validate(healthDataSchema), healthController.syncHealthData.bind(healthController));
router.post('/meditation', validate(meditationSchema), healthController.logMeditation.bind(healthController));
router.get('/today', healthController.getTodayData.bind(healthController));
router.get('/history', healthController.getHistoryData.bind(healthController));
router.get('/stats', healthController.getStats.bind(healthController));
router.get('/tribulation', healthController.checkTribulation.bind(healthController));

export default router;
