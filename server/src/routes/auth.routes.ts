import { Router, Request, Response } from 'express';
import { authController } from '../controllers/auth.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { authRateLimiter, strictRateLimiter } from '../middleware/rate-limiter';
import { validate, registerSchema, loginSchema, updateUserSchema } from '../validators';
import { SmsService } from '../services/sms.service';

const router = Router();

// 公开路由 - 使用限流
router.post('/register', authRateLimiter, validate(registerSchema), authController.register.bind(authController));
router.post('/login', authRateLimiter, validate(loginSchema), authController.login.bind(authController));
router.post('/refresh-token', authRateLimiter, authController.refreshToken.bind(authController));

// 短信验证码 - 忘记密码
router.post('/sms/send', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const { phone } = req.body;
    if (!phone) {
      return res.json({ code: 400, message: '请输入手机号', timestamp: Date.now() });
    }
    const result = await SmsService.sendCode(phone);
    res.json({ code: result.success ? 0 : 400, message: result.message, timestamp: Date.now() });
  } catch (error) {
    res.json({ code: 500, message: '发送验证码失败', timestamp: Date.now() });
  }
});

router.post('/sms/reset-password', strictRateLimiter, async (req: Request, res: Response) => {
  try {
    const { phone, code, new_password } = req.body;
    if (!phone || !code || !new_password) {
      return res.json({ code: 400, message: '参数不完整', timestamp: Date.now() });
    }
    const result = await SmsService.verifyAndResetPassword(phone, code, new_password);
    res.json({ code: result.success ? 0 : 400, message: result.message, timestamp: Date.now() });
  } catch (error) {
    res.json({ code: 500, message: '密码重置失败', timestamp: Date.now() });
  }
});

// 修改密码（已登录）
router.put('/password', authMiddleware, async (req: Request, res: Response) => {
  try {
    const userId = req.userId!;
    const { old_password, new_password } = req.body;
    if (!old_password || !new_password) {
      return res.json({ code: 400, message: '请填写完整', timestamp: Date.now() });
    }
    if (new_password.length < 6) {
      return res.json({ code: 400, message: '新密码至少6位', timestamp: Date.now() });
    }
    const bcrypt = require('bcrypt');
    const { userRepository } = require('../models/user.repository');
    const user = userRepository.findById(userId);
    if (!user) {
      return res.json({ code: 404, message: '用户不存在', timestamp: Date.now() });
    }
    const isValid = await bcrypt.compare(old_password, user.password_hash);
    if (!isValid) {
      return res.json({ code: 400, message: '当前密码错误', timestamp: Date.now() });
    }
    const passwordHash = await bcrypt.hash(new_password, 10);
    userRepository.update(userId, { password_hash: passwordHash });
    res.json({ code: 0, message: '密码修改成功', timestamp: Date.now() });
  } catch (error) {
    res.json({ code: 500, message: '密码修改失败', timestamp: Date.now() });
  }
});

// 敏感操作使用严格限流
router.delete('/me', strictRateLimiter, authMiddleware, authController.deleteUser.bind(authController));

// 需要认证的路由
router.get('/me', authMiddleware, authController.getCurrentUser.bind(authController));
router.put('/me', authMiddleware, validate(updateUserSchema), authController.updateUser.bind(authController));
router.post('/logout', authMiddleware, authController.logout.bind(authController));

export default router;
