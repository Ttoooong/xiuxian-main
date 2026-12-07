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
import presenceRoutes from './presence.routes';
import postRoutes from './post.routes';
import giftRoutes from './gift.routes';
import sectMuteRoutes from './sect-mute.routes';
import paymentRoutes from './payment.routes';
import couponRoutes from './coupon.routes';
import invoiceRoutes from './invoice.routes';
import pushRoutes from './push.routes';
import oauthRoutes from './oauth.routes';
import devRoutes from './dev.routes';
import analyticsRoutes from './analytics.routes';
import uploadRoutes from './upload.routes';
import wuxingRealmRoutes from './wuxing-realm.routes';
import jianghuRoutes from './jianghu.routes';
import storyRoutes from './story.routes';
import codexRoutes from './codex.routes';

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
      presence: '/presence',
      posts: '/posts',
      gifts: '/gifts',
      'sect-mutes': '/sect-mutes/:sectId',
      // 块3 新增
      payment: '/payment',
      coupons: '/coupons',
      invoices: '/invoices',
      push: '/push',
      oauth: '/oauth',
      upload: '/upload/:kind',
      // 武侠内容层
      'wuxing-realm': '/wuxing-realm',
      jianghu: '/jianghu',
      story: '/story',
      codex: '/codex',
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
      leaderboardLimit: config.leaderboard.limit,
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

// 块2 新增路由
router.use('/presence', presenceRoutes);
router.use('/posts', postRoutes);
router.use('/gifts', giftRoutes);
router.use('/sect-mutes', sectMuteRoutes);

// 块3 新增路由
router.use('/payment', paymentRoutes);
router.use('/coupons', couponRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/push', pushRoutes);
router.use('/oauth', oauthRoutes);
router.use('/dev', devRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/upload', uploadRoutes);

// 武侠内容层（Phase 0-3）
router.use('/wuxing-realm', wuxingRealmRoutes);
router.use('/jianghu', jianghuRoutes);
router.use('/story', storyRoutes);
router.use('/codex', codexRoutes);

export default router;