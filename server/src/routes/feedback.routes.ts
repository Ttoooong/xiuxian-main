import { Router } from 'express';
import { feedbackController } from '../controllers/feedback.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate } from '../validators';
import Joi from 'joi';

const createFeedbackSchema = Joi.object({
  type: Joi.string().valid('bug', 'suggestion', 'complaint', 'other').required().messages({
    'any.only': '反馈类型必须是 bug、suggestion、complaint 或 other',
    'any.required': '请选择反馈类型',
  }),
  content: Joi.string().min(10).max(1000).required().messages({
    'string.min': '反馈内容至少 {#limit} 个字符',
    'string.max': '反馈内容最多 {#limit} 个字符',
    'any.required': '请填写反馈内容',
  }),
  images: Joi.array().items(Joi.string().max(500)).max(5).optional().messages({
    'array.max': '最多上传 {#limit} 张图片',
  }),
}).options({ stripUnknown: true });

const router = Router();

// 所有路由都需要认证
router.use(authMiddleware);

router.get('/types', feedbackController.getFeedbackTypes.bind(feedbackController));
router.get('/', feedbackController.getUserFeedbacks.bind(feedbackController));
router.post('/', validate(createFeedbackSchema), feedbackController.createFeedback.bind(feedbackController));
router.get('/:feedbackId', feedbackController.getFeedback.bind(feedbackController));
router.delete('/:feedbackId', feedbackController.deleteFeedback.bind(feedbackController));

export default router;
