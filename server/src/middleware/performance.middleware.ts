import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

// 接口 QPS 统计
const qpsMap = new Map<string, { count: number; totalLatency: number; latencies: number[]; windowStart: number }>();
const WINDOW_MS = 60 * 1000;

function getBucket(path: string) {
  const now = Date.now();
  let bucket = qpsMap.get(path);
  if (!bucket || now - bucket.windowStart > WINDOW_MS) {
    bucket = { count: 0, totalLatency: 0, latencies: [], windowStart: now };
    qpsMap.set(path, bucket);
  }
  return bucket;
}

export function performanceMiddleware(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const path = req.originalUrl || req.url;

    if (duration > 1000) {
      logger.warn(`[Slow Request] ${req.method} ${path} ${duration}ms ${res.statusCode}`);
    }

    const bucket = getBucket(path);
    bucket.count++;
    bucket.totalLatency += duration;
    bucket.latencies.push(duration);
  });

  next();
}

export function getPerformanceStats() {
  const now = Date.now();
  const stats: Record<string, { qps: number; avgMs: number; p99Ms: number; p50Ms: number }> = {};

  for (const [path, bucket] of qpsMap.entries()) {
    if (now - bucket.windowStart > WINDOW_MS) continue;

    const sorted = [...bucket.latencies].sort((a, b) => a - b);
    const len = sorted.length;

    stats[path] = {
      qps: bucket.count / (WINDOW_MS / 1000),
      avgMs: Math.round(bucket.totalLatency / bucket.count),
      p99Ms: sorted[Math.floor(len * 0.99)] ?? 0,
      p50Ms: sorted[Math.floor(len * 0.5)] ?? 0,
    };
  }

  return stats;
}

export function getSystemMetrics() {
  const mem = process.memoryUsage();
  const cpu = process.cpuUsage();
  return {
    memory: {
      rss: mem.rss,
      heapTotal: mem.heapTotal,
      heapUsed: mem.heapUsed,
      external: mem.external,
    },
    cpu: {
      user: cpu.user,
      system: cpu.system,
    },
    uptime: process.uptime(),
    pid: process.pid,
  };
}

let dbPoolStats = { active: 0, idle: 0, waiting: 0 };
export function setPoolStats(stats: { active: number; idle: number; waiting: number }) {
  dbPoolStats = stats;
}
export function getDbPoolStats() {
  return dbPoolStats;
}

// Alias for backward compatibility
export const performanceMonitor = performanceMiddleware;

export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction): void {
  const status = (err as any).statusCode || (err as any).status || 500;
  logger.error(`[Error] ${req.method} ${req.url} ${status} ${err.message}`);
  res.status(status >= 100 && status < 600 ? status : 500).json({
    code: status,
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}
