import { Router } from 'express';
import { config } from '../config';
import authRoutes from './auth.routes';
import healthRoutes from './health.routes';
import realmRoutes from './realm.routes';
import leaderboardRoutes from './leaderboard.routes';
import sectRoutes from './sect.routes';
import skillRoutes from './skill.routes';
import pillRoutes from './pill.routes';
import friendRoutes from './friend.routes';
import vipRoutes from './vip.routes';
import settingsRoutes from './settings.routes';
import feedbackRoutes from './feedback.routes';
import orderRoutes from './order.routes';
import itemRoutes from './item.routes';
import taskRoutes from './task.routes';
import heavenTrialRoutes from './heaven_trial.routes';
import userRoutes from './user.routes';
import adminRoutes from './admin.routes';
import trueqiRoutes from './trueqi.routes';
import notificationRoutes from './notification.routes';
import messageRoutes from './message.routes';

const router = Router();

router.get('/', (req, res) => {
  res.json({
    code: 200,
    message: '修仙养生录 API 服务运行正常',
    version: '1.0.0',
    timestamp: Date.now(),
    endpoints: {
      auth: '/auth',
      health: '/health',
      realm: '/realm',
      leaderboard: '/leaderboard',
      sect: '/sect',
      skill: '/skill',
      pill: '/pill',
      friend: '/friend',
      vip: '/vip',
      settings: '/settings',
      feedback: '/feedback',
      order: '/order',
      items: '/items',
      tasks: '/tasks',
      'heaven-trial': '/heaven-trial',
      user: '/user',
      admin: '/admin',
      'true-qi': '/true-qi',
      notifications: '/notifications',
      messages: '/messages',
    },
  });
});

// 公开的游戏配置（不需要认证）
router.get('/config', (req, res) => {
  res.json({
    code: 0,
    message: 'success',
    data: {
      stepGoal: config.game.stepGoal,
      trialSkipCostCopper: config.game.trialSkipCostCopper,
    },
    timestamp: Date.now(),
  });
});

router.use('/auth', authRoutes);
router.use('/health', healthRoutes);
router.use('/realm', realmRoutes);
router.use('/leaderboard', leaderboardRoutes);
router.use('/sect', sectRoutes);
router.use('/skill', skillRoutes);
router.use('/pill', pillRoutes);
router.use('/friend', friendRoutes);
router.use('/vip', vipRoutes);
router.use('/settings', settingsRoutes);
router.use('/feedback', feedbackRoutes);
router.use('/order', orderRoutes);
router.use('/items', itemRoutes);
router.use('/tasks', taskRoutes);
router.use('/heaven-trial', heavenTrialRoutes);
router.use('/user', userRoutes);
router.use('/admin', adminRoutes);
router.use('/true-qi', trueqiRoutes);
router.use('/notifications', notificationRoutes);
router.use('/messages', messageRoutes);

export default router;
