import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'path';
import { config } from './config';
import routes from './routes';
import { notFoundHandler } from './middleware/auth.middleware';
import { errorHandler, performanceMonitor } from './middleware/performance.middleware';
import { i18nMiddleware } from './l10n/middleware';
import { initDatabaseAsync, initBaseData } from './models/database';
import { runMigrations } from './models/migrations';
import { tokenBlacklistRepository } from './models/token-blacklist.repository';
import { loginAttemptRepository } from './models/login-attempt.repository';
import { notificationRepository } from './models/notification.repository';
import { rbacRepository } from './models/rbac.repository';
import { leaderboardService } from './services/leaderboard.service';
import { apiRateLimiter } from './middleware/rate-limiter';
import { csrfProtection, setCsrfCookie } from './middleware/csrf.middleware';
import { logger } from './utils/logger';
import { breakthroughRepository } from './models/breakthrough.repository';
import { sensitiveWordFilter } from './utils/sensitive-filter';
import { cdnCacheHeaders } from './utils/image';
import { contentSeeder } from './services/content.seeder';
import { loadFactionTypeCache, loadSkillCache } from './services/power.service';
import cron from 'node-cron';

export async function createApp(): Promise<Express> {
  const app = express();

  // 初始化数据库
  await initDatabaseAsync();
  await runMigrations();
  await initBaseData();
  await rbacRepository.initDefaultRoles();

  // 武侠内容层：同步内容包 + 预加载缓存
  await contentSeeder.syncAll();
  await loadFactionTypeCache();
  await loadSkillCache();

  // 加载敏感词库并开启热更新监听
  sensitiveWordFilter.initialize();

  // 中间件
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    hsts: config.nodeEnv === 'production' ? {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    } : false,
  }));

  // HTTPS 重定向（生产环境）
  if (config.nodeEnv === 'production') {
    app.use((req, res, next) => {
      if (req.headers['x-forwarded-proto'] !== 'https' && req.headers['x-forwarded-proto'] !== 'https, http/1.1') {
        if (req.headers.host) {
          res.redirect(301, `https://${req.headers.host}${req.url}`);
          return;
        }
      }
      next();
    });
  }
  app.use(cors({
    origin: config.nodeEnv === 'production'
      ? ['https://xiuxian.health', 'https://www.xiuxian.health']
      : true,
    credentials: true,
  }));
  app.use(compression());
  // 自定义 morgan 格式，过滤 WebSocket URL 中的 token 参数
  app.use(morgan('combined', {
    skip: (req) => req.url.startsWith('/ws'),
  }));
  app.use(express.json({
    limit: '1mb',
    verify: (req: any, _res, buf) => {
      // 捕获原始 body 用于微信支付回调验签（AES 解密需要精确的字节序列）
      req.rawBody = buf.toString('utf8');
    },
  }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(setCsrfCookie);
  app.use(csrfProtection);
  app.use(performanceMonitor);
  app.use(i18nMiddleware);

  // 静态文件服务
  app.use(express.static(path.join(__dirname, '../public')));

  // T3：本地上传目录静态服务（仅 local backend；s3/CDN 由对象存储直出）
  // key 结构为 uploads/<kind>/...，落盘在 <localUploadDir>/uploads/... 下
  if (config.storage.backend === 'local') {
    const uploadsDir = path.resolve(config.storage.localUploadDir, 'uploads');
    app.use('/uploads', express.static(uploadsDir, {
      maxAge: config.storage.cdnCacheMaxAge * 1000,
      immutable: true,
      index: false,
      setHeaders: (res) => {
        for (const [k, v] of Object.entries(cdnCacheHeaders())) {
          res.setHeader(k, v);
        }
      },
    }));
  }

  // 全局限流（对 API 路由）
  app.use('/api', apiRateLimiter);

  // 根路由
  app.get('/', (req: Request, res: Response) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
  });

  // 健康检查
  app.get('/health', (req: Request, res: Response) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    });
  });

  // 就绪检查
  app.get('/ready', (req: Request, res: Response) => {
    res.json({
      status: 'ready',
      timestamp: new Date().toISOString(),
    });
  });

  // API 路由
  app.use('/api/v1', routes);

  // 404 处理
  app.use(notFoundHandler);

  // 错误处理
  app.use(errorHandler);

  // 定时任务：每小时清理过期的 Token 黑名单
  cron.schedule('0 * * * *', async () => {
    try {
      const cleaned = await tokenBlacklistRepository.cleanup();
      if (cleaned > 0) {
        logger.info(`Cleaned ${cleaned} expired tokens from blacklist`);
      }
    } catch (error) {
      logger.error('Token blacklist cleanup failed', { error });
    }
  });

  // 定时任务：每 10 分钟清理已到期的登录失败/锁定记录（T1.1）
  cron.schedule('*/10 * * * *', async () => {
    try {
      const cleaned = await loginAttemptRepository.cleanupExpired();
      if (cleaned > 0) {
        logger.info(`Cleaned ${cleaned} expired login-attempt records`);
      }
    } catch (error) {
      logger.error('Login attempt cleanup failed', { error });
    }
  });

  // 定时任务：每天清理90天前的已读通知
  cron.schedule('0 3 * * *', async () => {
    try {
      const cleaned = await notificationRepository.deleteOldNotifications(90);
      if (cleaned > 0) {
        logger.info(`Cleaned ${cleaned} old notifications`);
      }
    } catch (error) {
      logger.error('Notification cleanup failed', { error });
    }
  });

  // 定时任务：每天零点过期突破任务
  cron.schedule('0 0 * * *', async () => {
    try {
      const expired = await breakthroughRepository.expireOverdueTasks();
      if (expired > 0) {
        logger.info(`Expired ${expired} overdue breakthrough tasks`);
      }
    } catch (error) {
      logger.error('Breakthrough task expiration failed', { error });
    }
  });

  // 块2 定时任务：每小时清理过期禁言
  cron.schedule('0 * * * *', async () => {
    try {
      const { sectMuteService } = await import('./services/sect-mute.service');
      const cleaned = await sectMuteService.cleanupExpired();
      if (cleaned > 0) {
        logger.info(`Cleaned ${cleaned} expired sect mutes`);
      }
    } catch (error) {
      logger.error('Sect mute cleanup failed', { error });
    }
  });

  // 块3 定时任务：每5分钟取消超时订单
  cron.schedule('*/5 * * * *', async () => {
    try {
      const { orderService } = await import('./services/order.service');
      const cancelled = await orderService.cancelExpiredOrders();
      if (cancelled > 0) {
        logger.info(`Auto-cancelled ${cancelled} expired orders`);
      }
    } catch (error) {
      logger.error('Order auto-cancel failed', { error });
    }
  });

  // 块3 定时任务：每日支付对账（凌晨3点）
  // T1.6: 真对账逻辑（之前是 initCronJobs() 死代码 → app.ts 占位空 log → pending 订单永远对不上账）
  cron.schedule('0 3 * * *', async () => {
    logger.info('Daily payment reconciliation started');
    try {
      const { orderService } = await import('./services/order.service');
      const { getPaymentProvider } = await import('./services/payment');
      const db = (await import('./models/database')).default;

      // 24h 内创建但仍 pending 的订单：调 provider 反查真实状态并对账
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const pendingOrders = await db.all(
        `SELECT id, amount, payment_method FROM orders
         WHERE status = 'pending' AND created_at > ?
         ORDER BY created_at ASC`,
        [oneDayAgo]
      ) as Array<{ id: string; amount: number; payment_method: string | null }>;

      if (pendingOrders.length === 0) {
        logger.info('Reconciliation: no pending orders to check');
        return;
      }

      const provider = getPaymentProvider();
      let reconciled = 0;
      let failed = 0;
      for (const order of pendingOrders) {
        try {
          const result = await provider.queryOrder(order.id);
          if (result.status === 'paid' && result.transactionId) {
            await orderService.handlePaymentCallback(order.id, {
              transactionId: result.transactionId,
              paidAmount: result.paidAmount || order.amount,
              paidAt: result.paidAt || new Date().toISOString(),
              paymentMethod: order.payment_method || 'auto_reconcile',
            });
            reconciled++;
          }
        } catch (err: any) {
          failed++;
          logger.warn(`Reconciliation failed for order ${order.id}: ${err.message}`);
        }
      }
      logger.info(`Reconciliation completed: checked=${pendingOrders.length} reconciled=${reconciled} failed=${failed}`);
    } catch (error: any) {
      logger.error('Daily payment reconciliation error', { error: error.message });
    }
  });

  // 块3 定时任务：每日 VIP 自动续费检查（凌晨1点）
  cron.schedule('0 1 * * *', async () => {
    try {
      const { vipService } = await import('./services/vip.service');
      const renewed = await vipService.processAutoRenewals();
      if (renewed > 0) {
        logger.info(`Auto-renewed ${renewed} VIP memberships`);
      }
    } catch (error) {
      logger.error('VIP auto-renewal failed', { error });
    }
  });

  // 块2 T1.2：每月 1 号 02:00 历史消息归档（>180 天）
  cron.schedule('0 2 1 * *', async () => {
    try {
      const { archiveService } = await import('./services/archive.service');
      const result = await archiveService.archive();
      if (result.archived > 0) {
        logger.info(`Archived ${result.archived} old messages (>180 days), deleted ${result.deleted}`);
      } else {
        logger.info('Archive run: no messages to archive');
      }
    } catch (error) {
      logger.error('Message archive failed', { error });
    }
  });

  // 块2 T1.2：每月 1 号 03:00 清理超期归档（>730 天）
  cron.schedule('0 3 1 * *', async () => {
    try {
      const { archiveService } = await import('./services/archive.service');
      const purged = await archiveService.purge();
      if (purged > 0) {
        logger.info(`Purged ${purged} very old archive records (>730 days)`);
      }
    } catch (error) {
      logger.error('Archive purge failed', { error });
    }
  });

  // 块3 T2：每日凌晨 02:10 全量 mysqldump 备份（10 分钟避开归档 cron）
  cron.schedule('10 2 * * *', async () => {
    try {
      const { backupService } = await import('./services/backup.service');
      const result = await backupService.runDailyBackup();
      if (result.success) {
        logger.info(`Daily backup OK: ${result.filePath} (${result.sizeBytes}B in ${result.durationMs}ms)`);
      } else {
        logger.warn(`Daily backup skipped: ${result.error}`);
      }
      // 每次跑完顺手清理过期
      await backupService.pruneOldBackups(30);
    } catch (error: any) {
      logger.error('Daily backup cron failed', { error: error.message });
    }
  });

  // 块3 T2：每 5 分钟 binlog 增量备份（RPO < 5 分钟）
  cron.schedule('*/5 * * * *', async () => {
    try {
      const { backupService } = await import('./services/backup.service');
      const result = await backupService.runBinlogBackup({ sinceSeconds: 300 });
      if (result.success) {
        logger.info(`Binlog backup OK: ${result.filePath} (${result.sizeBytes}B)`);
      } else {
        // 首次部署 binlog 可能未启用 → 仅 debug，cron 不应崩
        logger.debug(`Binlog backup skipped: ${result.error}`);
      }
    } catch (error: any) {
      logger.error('Binlog backup cron failed', { error: error.message });
    }
  });

  return app;
}

export default createApp;
