/**
 * 在线状态 REST 接口
 */

import { Router, NextFunction } from 'express';
import { presenceService } from '../services/presence.service';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();
router.use(authMiddleware);

// 批量查询在线状态
router.post('/batch', async (req, res, next: NextFunction) => {
  try {
    const { user_ids } = req.body as { user_ids: string[] };
    if (!Array.isArray(user_ids) || user_ids.length === 0) {
      return res.status(400).json({ code: 400, message: 'user_ids is required', timestamp: Date.now() });
    }
    const unique = Array.from(new Set(user_ids)).slice(0, 200);
    const list = await presenceService.getPresence(unique);
    res.json({ code: 0, message: 'success', data: list, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 单个用户在线状态
router.get('/:userId', async (req, res, next: NextFunction) => {
  try {
    const info = await presenceService.getOne(req.params.userId);
    res.json({ code: 0, message: 'success', data: info, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

export default router;