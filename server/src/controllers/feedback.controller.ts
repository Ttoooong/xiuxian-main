import { Request, Response, NextFunction } from 'express';
import { feedbackService } from '../services/feedback.service';

export class FeedbackController {
  // 创建反馈
  createFeedback(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { type, content, images } = req.body;

      const feedback = feedbackService.createFeedback(userId, { type, content, images });

      res.status(201).json({
        code: 0,
        message: '反馈提交成功',
        data: feedback,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取用户反馈列表
  getUserFeedbacks(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
      const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);

      const result = feedbackService.getUserFeedbacks(userId, limit, offset);

      res.json({
        code: 0,
        message: 'success',
        data: result,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取反馈详情
  getFeedback(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { feedbackId } = req.params;

      const feedback = feedbackService.getFeedback(feedbackId, userId);

      res.json({
        code: 0,
        message: 'success',
        data: feedback,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 删除反馈
  deleteFeedback(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { feedbackId } = req.params;

      const result = feedbackService.deleteFeedback(feedbackId, userId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取反馈类型列表
  getFeedbackTypes(req: Request, res: Response, next: NextFunction): void {
    try {
      const types = feedbackService.getFeedbackTypes();

      res.json({
        code: 0,
        message: 'success',
        data: types,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const feedbackController = new FeedbackController();
