import { Request, Response, NextFunction } from 'express';
import { feedbackService } from '../services/feedback.service';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class FeedbackController {
  // 创建反馈
  createFeedback = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { type, content, images } = req.body;

    const feedback = await feedbackService.createFeedback(userId, { type, content, images });

    res.status(201).json({
      code: 0,
      message: '反馈提交成功',
      data: feedback,
      timestamp: Date.now(),
    });
  });

  // 获取用户反馈列表
  getUserFeedbacks = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);

    const result = await feedbackService.getUserFeedbacks(userId, limit, offset);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 获取反馈详情
  getFeedback = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { feedbackId } = req.params;

    const feedback = await feedbackService.getFeedback(feedbackId, userId);

    res.json({
      code: 0,
      message: 'success',
      data: feedback,
      timestamp: Date.now(),
    });
  });

  // 删除反馈
  deleteFeedback = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { feedbackId } = req.params;

    const result = await feedbackService.deleteFeedback(feedbackId, userId);

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 获取反馈类型列表
  getFeedbackTypes = asyncHandler(async (req: Request, res: Response) => {
    const types = feedbackService.getFeedbackTypes();

    res.json({
      code: 0,
      message: 'success',
      data: types,
      timestamp: Date.now(),
    });
  });
}

export const feedbackController = new FeedbackController();