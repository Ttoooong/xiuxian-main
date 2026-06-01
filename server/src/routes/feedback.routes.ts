import { Router } from 'express';
import { feedbackController } from '../controllers/feedback.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

// 所有路由都需要认证
router.use(authMiddleware);

router.get('/types', feedbackController.getFeedbackTypes.bind(feedbackController));
router.get('/', feedbackController.getUserFeedbacks.bind(feedbackController));
router.post('/', feedbackController.createFeedback.bind(feedbackController));
router.get('/:feedbackId', feedbackController.getFeedback.bind(feedbackController));
router.delete('/:feedbackId', feedbackController.deleteFeedback.bind(feedbackController));

export default router;
