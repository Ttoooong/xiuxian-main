import { Router, Request, Response } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { analyticsService } from '../services/analytics/analytics.service';
import { abTestService } from '../services/analytics/ab_test.service';
import db from '../models/database';

const router = Router();

// 埋点事件上报
router.post('/event', authMiddleware, async (req: Request, res: Response) => {
  const { event } = req.body;
  if (!event) {
    res.status(400).json({ code: 400, message: 'event is required' });
    return;
  }
  await analyticsService.trackEvent(event, req.userId!, req.body.params);
  res.json({ code: 0, message: 'ok' });
});

// 用户画像
router.get('/profile', authMiddleware, async (req: Request, res: Response) => {
  const profile = await analyticsService.getUserProfile(req.userId!);
  res.json({ code: 0, data: profile });
});

// 漏斗分析
router.get('/funnel', authMiddleware, async (req: Request, res: Response) => {
  const funnel = await analyticsService.getFunnelAnalysis();
  res.json({ code: 0, data: funnel });
});

// 留存分析
router.get('/retention', authMiddleware, async (req: Request, res: Response) => {
  const retention = await analyticsService.getRetentionAnalysis();
  res.json({ code: 0, data: retention });
});

// A/B 测试
router.get('/ab-tests', authMiddleware, (_req: Request, res: Response) => {
  res.json({ code: 0, data: abTestService.getTests() });
});

router.post('/ab-tests/exposure', authMiddleware, async (req: Request, res: Response) => {
  const { testId, variant } = req.body;
  if (!testId || !variant) {
    res.status(400).json({ code: 400, message: 'testId and variant required' });
    return;
  }
  await abTestService.recordExposure(req.userId!, testId, variant);
  res.json({ code: 0, message: 'ok' });
});

router.post('/ab-tests/conversion', authMiddleware, async (req: Request, res: Response) => {
  const { testId, event } = req.body;
  if (!testId || !event) {
    res.status(400).json({ code: 400, message: 'testId and event required' });
    return;
  }
  await abTestService.recordConversion(req.userId!, testId, event);
  res.json({ code: 0, message: 'ok' });
});

// 数据导出
router.get('/export/events', authMiddleware, async (req: Request, res: Response) => {
  const format = (req.query.format as string) || 'json';
  const from = (req.query.from as string) || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const to = (req.query.to as string) || new Date().toISOString();

  const rows = await db.all(
    `SELECT event, user_id, params, created_at FROM analytics_events
     WHERE created_at >= ? AND created_at <= ?
     ORDER BY created_at ASC
     LIMIT 10000`,
    [from, to]
  );

  if (format === 'csv') {
    const header = 'event,user_id,params,created_at\n';
    const csvRows = (rows as any[]).map(r =>
      `"${r.event}","${r.user_id}","${(r.params || '').replace(/"/g, '""')}","${r.created_at}"`
    ).join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="analytics_export.csv"');
    res.send(header + csvRows);
  } else {
    res.json({ code: 0, data: rows, total: (rows as any[]).length });
  }
});

export default router;