import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import { authController } from '../controllers/auth.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { authRateLimiter, strictRateLimiter } from '../middleware/rate-limiter';
import { hmacSignature } from '../middleware/hmac.middleware';
import { validate, registerSchema, loginSchema, updateUserSchema, refreshTokenSchema, resetPasswordSchema } from '../validators';
import Joi from 'joi';

const sendSmsSchema = Joi.object({
  phone: Joi.string().pattern(/^1[3-9]\d{9}$/).required().messages({
    'string.pattern.base': '手机号格式不正确',
    'any.required': '请输入手机号',
  }),
}).options({ stripUnknown: true });

const changePasswordSchema = Joi.object({
  old_password: Joi.string().required().messages({
    'any.required': '请输入当前密码',
  }),
  new_password: Joi.string().min(8).max(100).pattern(/^(?=.*[A-Za-z])(?=.*\d).{8,}$/).required().messages({
    'string.min': '新密码至少 {#limit} 个字符',
    'string.max': '新密码最多 {#limit} 个字符',
    'string.pattern.base': '新密码必须包含字母和数字',
    'any.required': '请输入新密码',
  }),
}).options({ stripUnknown: true });
import { SmsService } from '../services/sms.service';
import { userRepository } from '../models/user.repository';
import { tokenBlacklistRepository } from '../models/token-blacklist.repository';

const router = Router();

// 公开路由 - 使用限流 + HMAC 签名校验（防重放/篡改）
router.post('/register', authRateLimiter, hmacSignature, validate(registerSchema), authController.register.bind(authController));
router.post('/login', authRateLimiter, hmacSignature, validate(loginSchema), authController.login.bind(authController));
router.post('/refresh-token', authRateLimiter, validate(refreshTokenSchema), authController.refreshToken.bind(authController));

// 短信验证码 - 忘记密码
router.post('/sms/send', authRateLimiter, validate(sendSmsSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { phone } = req.body;
    const result = await SmsService.sendCode(phone);
    res.json({ code: result.success ? 0 : 400, message: result.message, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

router.post('/sms/reset-password', strictRateLimiter, validate(resetPasswordSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { phone, code, new_password } = req.body;
    const result = await SmsService.verifyAndResetPassword(phone, code, new_password);
    res.json({ code: result.success ? 0 : 400, message: result.message, timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 修改密码（已登录）
router.put('/password', authMiddleware, hmacSignature, validate(changePasswordSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const { old_password, new_password } = req.body;
    const user = await userRepository.findById(userId);
    if (!user) {
      return res.status(404).json({ code: 404, message: '用户不存在', timestamp: Date.now() });
    }
    const isValid = await bcrypt.compare(old_password, user.password_hash);
    if (!isValid) {
      return res.status(400).json({ code: 400, message: '当前密码错误', timestamp: Date.now() });
    }
    const passwordHash = await bcrypt.hash(new_password, 10);
    await userRepository.updatePassword(userId, passwordHash);
    // 密码变更后废除该用户所有已有 token
    await tokenBlacklistRepository.revokeUserTokens(userId);
    res.json({ code: 0, message: '密码修改成功', timestamp: Date.now() });
  } catch (error) {
    next(error);
  }
});

// 敏感操作使用严格限流
router.delete('/me', strictRateLimiter, authMiddleware, authController.deleteUser.bind(authController));

// 需要认证的路由
router.get('/me', authMiddleware, authController.getCurrentUser.bind(authController));
router.put('/me', authMiddleware, validate(updateUserSchema), authController.updateUser.bind(authController));
router.post('/logout', authMiddleware, authController.logout.bind(authController));

export default router;
