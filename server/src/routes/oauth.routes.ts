import { Router } from 'express';
import { oauthService } from '../services/auth/oauth.service';
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth.middleware';
import { getOAuthProvider } from '../services/auth/oauth';
import { hmacSignature } from '../middleware/hmac.middleware';
import { validate } from '../validators';
import Joi from 'joi';

const callbackSchema = Joi.object({
  code: Joi.string().required().messages({
    'string.empty': '授权码不能为空',
    'any.required': '缺少授权码',
  }),
}).options({ stripUnknown: true });

const bindSchema = Joi.object({
  code: Joi.string().required(),
}).options({ stripUnknown: true });

const router = Router();

// 获取 OAuth 授权 URL
router.get('/:provider/auth-url', async (req, res) => {
  const { provider } = req.params;
  const redirectUri = (req.query.redirect_uri as string) || `${req.protocol}://${req.get('host')}/api/v1/oauth/${provider}/callback`;

  try {
    const oauthProvider = getOAuthProvider(provider);
    const state = req.query.state as string || '';
    const authUrl = oauthProvider.getAuthUrl(redirectUri, state);

    res.json({
      code: 0,
      message: 'success',
      data: { auth_url: authUrl },
      timestamp: Date.now(),
    });
  } catch (err: any) {
    res.status(400).json({ code: 400, message: err.message, timestamp: Date.now() });
  }
});

// OAuth 回调
router.post('/:provider/callback', async (req, res) => {
  const { provider } = req.params;
  const { code } = req.body;

  if (!code) {
    res.status(400).json({ code: 400, message: '缺少授权码', timestamp: Date.now() });
    return;
  }

  try {
    const result = await oauthService.login(provider, code);
    // 生成 JWT token（复用 auth.service 逻辑）
    const { authService } = await import('../services/auth.service');
    const tokens = await authService.loginById(result.userId);

    res.json({
      code: 0,
      message: result.isNewUser ? '注册成功' : '登录成功',
      data: { ...tokens, is_new_user: result.isNewUser },
      timestamp: Date.now(),
    });
  } catch (err: any) {
    res.status(401).json({ code: 401, message: err.message, timestamp: Date.now() });
  }
});

// 绑定 OAuth（需登录）
router.post('/bind/:provider', optionalAuthMiddleware, hmacSignature, validate(bindSchema), async (req, res) => {
  const userId = req.userId!;
  const { provider } = req.params;
  const { code } = req.body;

  try {
    const oauthProvider = getOAuthProvider(provider);
    const userInfo = await oauthProvider.getUserInfo(code);
    await oauthService.bindOAuth(userId, provider, userInfo);

    res.json({
      code: 0,
      message: '绑定成功',
      timestamp: Date.now(),
    });
  } catch (err: any) {
    res.status(400).json({ code: 400, message: err.message, timestamp: Date.now() });
  }
});

// 解绑 OAuth（需登录）
router.post('/unbind/:provider', authMiddleware, async (req, res) => {
  const userId = req.userId!;
  const { provider } = req.params;

  try {
    await oauthService.unbindOAuth(userId, provider);
    res.json({
      code: 0,
      message: '解绑成功',
      timestamp: Date.now(),
    });
  } catch (err: any) {
    res.status(400).json({ code: 400, message: err.message, timestamp: Date.now() });
  }
});

// 获取用户 OAuth 绑定列表（需登录）
router.get('/bindings', authMiddleware, async (req, res) => {
  const userId = req.userId!;
  const bindings = await oauthService.getUserBindings(userId);

  res.json({
    code: 0,
    message: 'success',
    data: bindings,
    timestamp: Date.now(),
  });
});

export default router;