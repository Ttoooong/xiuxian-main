/**
 * 开发/沙箱辅助路由
 * 仅 dev 模式下可用。
 */
import { Router } from 'express';
import { SmsService } from '../services/sms.service';

const router = Router();

// 获取 Mock 模式下最近短信
// GET /dev/sms/recent
router.get('/sms/recent', (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    res.status(403).json({ code: 403, message: 'Forbidden', timestamp: Date.now() });
    return;
  }

  const codes = SmsService.getMockRecentCodes();
  res.json({
    code: 0,
    message: 'success',
    data: codes,
    timestamp: Date.now(),
  });
});

export default router;