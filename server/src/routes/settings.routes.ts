import { Router } from 'express';
import { settingsController } from '../controllers/settings.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate } from '../validators';
import { updateSettingsSchema } from '../validators';

const router = Router();

// 所有路由都需要认证
router.use(authMiddleware);

router.get('/', settingsController.getSettings.bind(settingsController));
router.put('/', validate(updateSettingsSchema), settingsController.updateSettings.bind(settingsController));
router.post('/reset', settingsController.resetSettings.bind(settingsController));

export default router;
