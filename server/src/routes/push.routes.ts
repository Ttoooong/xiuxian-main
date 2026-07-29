import { Router } from 'express';
import { pushService } from '../services/push.service';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate } from '../validators';
import Joi from 'joi';

const registerSchema = Joi.object({
  platform: Joi.string().valid('ios', 'android', 'web').required(),
  device_token: Joi.string().required(),
}).options({ stripUnknown: true });

const preferenceSchema = Joi.object({
  push_enabled: Joi.boolean().required(),
}).options({ stripUnknown: true });

const router = Router();

router.use(authMiddleware);

// 注册设备
router.post('/register', validate(registerSchema), async (req, res) => {
  const userId = req.userId!;
  const { platform, device_token } = req.body;

  const device = await pushService.registerDevice({ userId, platform, deviceToken: device_token });

  res.json({
    code: 0,
    message: '设备注册成功',
    data: device,
    timestamp: Date.now(),
  });
});

// 注销设备
router.post('/unregister', async (req, res) => {
  const { device_token } = req.body;

  if (device_token) {
    await pushService.unregisterDevice(device_token);
  }

  res.json({
    code: 0,
    message: '设备已注销',
    timestamp: Date.now(),
  });
});

// 获取设备列表
router.get('/devices', async (req, res) => {
  const userId = req.userId!;
  const devices = await pushService.getUserDevices(userId);

  res.json({
    code: 0,
    message: 'success',
    data: devices,
    timestamp: Date.now(),
  });
});

// 更新推送偏好
router.put('/devices/:deviceId/preference', validate(preferenceSchema), async (req, res) => {
  const userId = req.userId!;
  const { deviceId } = req.params;
  const { push_enabled } = req.body;

  await pushService.updatePushPreference(userId, deviceId, push_enabled);

  res.json({
    code: 0,
    message: '推送偏好已更新',
    timestamp: Date.now(),
  });
});

export default router;