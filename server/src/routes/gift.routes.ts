/**
 * 礼物（互赠）REST 接口
 */

import { Router, NextFunction } from 'express';
import { giftService } from '../services/gift.service';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();
router.use(authMiddleware);

// 礼物目录
router.get('/catalog', async (req, res, next: NextFunction) => {
  try {
    const list = await giftService.listCatalog();
    res.json({ code: 0, message: 'success', data: list, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 赠送礼物
router.post('/send', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { receiver_id, gift_id, message } = req.body as {
      receiver_id: string; gift_id: string; message?: string;
    };
    if (!receiver_id || !gift_id) {
      return res.status(400).json({ code: 400, message: 'receiver_id and gift_id are required', timestamp: Date.now() });
    }
    const record = await giftService.sendGift(userId, receiver_id, gift_id, message);
    res.json({ code: 0, message: 'success', data: record, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 送出记录
router.get('/sent', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
    const list = await giftService.listSentGifts(userId, limit);
    res.json({ code: 0, message: 'success', data: list, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 接收记录
router.get('/received', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
    const list = await giftService.listReceivedGifts(userId, limit);
    res.json({ code: 0, message: 'success', data: list, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

export default router;