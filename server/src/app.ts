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
import { initDatabaseAsync, initBaseData, saveDatabase } from './models/database';
import { tokenBlacklistRepository } from './models/token-blacklist.repository';
import { notificationRepository } from './models/notification.repository';
import { rbacRepository } from './models/rbac.repository';
import { leaderboardService } from './services/leaderboard.service';
import { apiRateLimiter } from './middleware/rate-limiter';
import { logger } from './utils/logger';
import { breakthroughRepository } from './models/breakthrough.repository';
import cron from 'node-cron';

export async function createApp(): Promise<Express> {
  const app = express();

  // 初始化数据库
  await initDatabaseAsync();
  initBaseData();
  rbacRepository.initDefaultRoles();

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
  }));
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
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(performanceMonitor);

  // 静态文件服务
  app.use(express.static(path.join(__dirname, '../public')));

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

  // 定时任务：每分钟保存数据库
  cron.schedule('* * * * *', () => {
    try {
      saveDatabase();
      logger.info('Database auto-saved');
    } catch (error) {
      logger.error('Database auto-save failed', { error });
    }
  });

  // 定时任务：每小时清理过期的 Token 黑名单
  cron.schedule('0 * * * *', () => {
    try {
      const cleaned = tokenBlacklistRepository.cleanup();
      if (cleaned > 0) {
        logger.info(`Cleaned ${cleaned} expired tokens from blacklist`);
      }
    } catch (error) {
      logger.error('Token blacklist cleanup failed', { error });
    }
  });

  // 定时任务：每天清理90天前的已读通知
  cron.schedule('0 3 * * *', () => {
    try {
      const cleaned = notificationRepository.deleteOldNotifications(90);
      if (cleaned > 0) {
        logger.info(`Cleaned ${cleaned} old notifications`);
      }
    } catch (error) {
      logger.error('Notification cleanup failed', { error });
    }
  });

  // 定时任务：每天零点过期突破任务
  cron.schedule('0 0 * * *', () => {
    try {
      const expired = breakthroughRepository.expireOverdueTasks();
      if (expired > 0) {
        logger.info(`Expired ${expired} overdue breakthrough tasks`);
      }
    } catch (error) {
      logger.error('Breakthrough task expiration failed', { error });
    }
  });

  return app;
}

export default createApp;
