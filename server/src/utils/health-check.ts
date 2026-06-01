import { Request, Response } from 'express';
import db from '../models/database';

interface HealthCheckResult {
  status: 'healthy' | 'unhealthy';
  uptime: number;
  timestamp: string;
  memory: {
    heapUsed: number;
    heapTotal: number;
    rss: number;
  };
  checks: {
    database: boolean;
    timestamp: string;
  };
}

export async function performHealthCheck(): Promise<HealthCheckResult> {
  const memoryUsage = process.memoryUsage();

  let databaseOk = false;
  try {
    const stmt = db.prepare('SELECT 1');
    stmt.step();
    stmt.free();
    databaseOk = true;
  } catch (error) {
    console.error('Database health check failed:', error);
  }

  return {
    status: databaseOk ? 'healthy' : 'unhealthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    memory: {
      heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024),
      heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024),
      rss: Math.round(memoryUsage.rss / 1024 / 1024),
    },
    checks: {
      database: databaseOk,
      timestamp: new Date().toISOString(),
    },
  };
}

export function healthCheckHandler(req: Request, res: Response): void {
  performHealthCheck().then((result) => {
    const statusCode = result.status === 'healthy' ? 200 : 503;
    res.status(statusCode).json(result);
  });
}

export function detailedHealthCheckHandler(req: Request, res: Response): void {
  performHealthCheck().then((result) => {
    const statusCode = result.status === 'healthy' ? 200 : 503;

    const detailedResult = {
      ...result,
      environment: process.env.NODE_ENV || 'development',
      nodeVersion: process.version,
      platform: process.platform,
      cpu: {
        arch: process.arch,
        cores: require('os').cpus().length,
      },
    };

    res.status(statusCode).json(detailedResult);
  });
}
