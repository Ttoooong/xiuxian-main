import { Router, NextFunction } from 'express';
import { notificationRepository } from '../models/notification.repository';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();
router.use(authMiddleware);

// 获取通知列表
router.get('/', (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);

    const notifications = notificationRepository.findByUser(userId, limit, offset);
    const unreadCount = notificationRepository.getUnreadCount(userId);

    res.json({
      code: 0,
      message: 'success',
      data: { notifications, unread_count: unreadCount },
      timestamp: Date.now()
    });
  } catch (error) {
    next(error);
  }
});

// 获取未读数量
router.get('/unread-count', (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const unreadCount = notificationRepository.getUnreadCount(userId);
    res.json({ code: 0, message: 'success', data: { unread_count: unreadCount }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 标记单条已读
router.put('/:id/read', (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const notificationId = req.params.id;
    notificationRepository.markAsRead(userId, notificationId);
    res.json({ code: 0, message: 'success', timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 全部标记已读
router.put('/read-all', (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const count = notificationRepository.markAsRead(userId);
    res.json({ code: 0, message: 'success', data: { count }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 删除通知
router.delete('/:id', (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const notificationId = req.params.id;
    const deleted = notificationRepository.deleteById(userId, notificationId);
    if (!deleted) {
      return res.status(404).json({ code: 404, message: '通知不存在', timestamp: Date.now() });
    }
    res.json({ code: 0, message: 'success', timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

export default router;
