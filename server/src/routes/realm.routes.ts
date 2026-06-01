import { Router } from 'express';
import { realmController } from '../controllers/realm.controller';
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.get('/all', optionalAuthMiddleware, realmController.getAllRealms.bind(realmController));

router.use(authMiddleware);

router.get('/status', realmController.getBreakthroughStatus.bind(realmController));
router.post('/breakthrough', realmController.startBreakthrough.bind(realmController));
router.post('/breakthrough/:taskId/complete', realmController.completeBreakthrough.bind(realmController));
router.get('/me', realmController.getUserRealm.bind(realmController));

router.get('/breakthrough/status', realmController.getBreakthroughStatus.bind(realmController));

export default router;
