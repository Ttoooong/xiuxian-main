import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.get('/profile', authMiddleware, authController.getCurrentUser.bind(authController));
router.get('/export', authMiddleware, authController.exportUserData.bind(authController));
router.post('/gdpr-delete', authMiddleware, authController.gdprDeleteUser.bind(authController));

export default router;
