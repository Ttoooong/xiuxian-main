import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { captureException, addBreadcrumb } from '../utils/sentry';
import { AppError } from '../utils/errors';

export function performanceMonitor(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const threshold = 1000;

    if (duration > threshold) {
      logger.warn('Slow request detected', {
        method: req.method,
        path: req.path,
        duration,
        userId: req.userId,
        userAgent: req.get('user-agent'),
      });
    }

    addBreadcrumb(`${req.method} ${req.path}`, {
      duration,
      statusCode: res.statusCode,
      userId: req.userId,
    });
  });

  next();
}

export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction): void {
  const errorId = `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  // 如果是 AppError，使用其状态码和消息
  if (err instanceof AppError) {
    logger.warn('Operational error', {
      errorId,
      message: err.message,
      statusCode: err.statusCode,
      method: req.method,
      path: req.path,
      userId: req.userId,
    });

    res.status(err.statusCode).json({
      code: err.statusCode,
      message: err.message,
      errorId,
      timestamp: Date.now(),
    });
    return;
  }

  // 未知错误，记录详细信息（脱敏处理）
  const sanitizedBody = req.body ? { ...req.body } : {};
  if (sanitizedBody.password) sanitizedBody.password = '***';
  if (sanitizedBody.old_password) sanitizedBody.old_password = '***';
  if (sanitizedBody.new_password) sanitizedBody.new_password = '***';

  logger.error('Unhandled error', {
    errorId,
    message: err.message,
    stack: err.stack,
    method: req.method,
    path: req.path,
    userId: req.userId,
    body: sanitizedBody,
    query: req.query,
  });

  captureException(err, {
    errorId,
    method: req.method,
    path: req.path,
    userId: req.userId,
  });

  res.status(500).json({
    code: 500,
    message: '服务器内部错误',
    errorId,
    timestamp: Date.now(),
  });
}

export function notFoundHandler(req: Request, res: Response): void {
  logger.warn('Route not found', {
    method: req.method,
    path: req.path,
    userId: req.userId,
  });

  res.status(404).json({
    code: 404,
    message: `Route ${req.method} ${req.path} not found`,
    timestamp: Date.now(),
  });
}
