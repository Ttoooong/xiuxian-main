import { Router, NextFunction } from 'express';
import { notificationRepository } from '../models/notification.repository';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();
router.use(authMiddleware);

// 获取通知列表（支持分类过滤）
router.get('/', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const category = req.query.category as string | undefined;

    const notifications = await notificationRepository.findByUser(userId, limit, offset, category);
    const unreadCount = await notificationRepository.getUnreadCount(userId, category);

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
router.get('/unread-count', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const category = req.query.category as string | undefined;
    const unreadCount = await notificationRepository.getUnreadCount(userId, category);
    res.json({ code: 0, message: 'success', data: { unread_count: unreadCount }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 按分类获取未读数量
router.get('/unread-count/by-category', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const map = await notificationRepository.getUnreadCountsByCategory(userId);
    res.json({ code: 0, message: 'success', data: map, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 标记单条已读
router.put('/:id/read', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const notificationId = req.params.id;
    await notificationRepository.markAsRead(userId, notificationId);
    res.json({ code: 0, message: 'success', timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 全部标记已读（支持分类）
router.put('/read-all', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const category = req.query.category as string | undefined;
    let count = 0;
    if (category && category !== 'all') {
      // 仅标记该分类已读
      const result = await (await import('../models/database')).default.run(
        'UPDATE notifications SET is_read = 1, read_at = ? WHERE user_id = ? AND is_read = 0 AND category = ?',
        [new Date().toISOString(), userId, category]
      );
      count = result.changes;
    } else {
      count = await notificationRepository.markAsRead(userId);
    }
    res.json({ code: 0, message: 'success', data: { count }, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 删除通知
router.delete('/:id', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const notificationId = req.params.id;
    const deleted = await notificationRepository.deleteById(userId, notificationId);
    if (!deleted) {
      return res.status(404).json({ code: 404, message: '通知不存在', timestamp: Date.now() });
    }
    res.json({ code: 0, message: 'success', timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

export default router;