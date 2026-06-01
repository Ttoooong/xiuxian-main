import winston from 'winston';
import path from 'path';
import fs from 'fs';
import { config } from '../config';

const logDir = path.resolve(__dirname, '../../logs');

if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  config.nodeEnv === 'production'
    ? winston.format.json()
    : winston.format.printf(({ timestamp, level, message, ...meta }) => {
        const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
        return `${timestamp} [${level.toUpperCase()}] ${message} ${metaStr}`;
      })
);

const transports: winston.transport[] = [
  new winston.transports.Console({
    format: winston.format.combine(winston.format.colorize(), winston.format.simple()),
  }),
  new winston.transports.File({
    filename: path.join(logDir, 'error.log'),
    level: 'error',
    maxsize: 10 * 1024 * 1024,
    maxFiles: 5,
  }),
  new winston.transports.File({
    filename: path.join(logDir, 'combined.log'),
    maxsize: 10 * 1024 * 1024,
    maxFiles: 5,
  }),
];

export const logger = winston.createLogger({
  level: config.log.level || 'info',
  format: logFormat,
  defaultMeta: { service: 'xiuxian-api' },
  transports,
});

export function logRequest(req: any): void {
  logger.info('HTTP Request', {
    method: req.method,
    path: req.path,
    query: req.query,
    ip: req.ip,
    userId: req.userId,
  });
}

export function logResponse(req: any, res: any, duration: number): void {
  const level = res.statusCode >= 400 ? 'warn' : 'info';
  logger[level]('HTTP Response', {
    method: req.method,
    path: req.path,
    statusCode: res.statusCode,
    duration,
    userId: req.userId,
  });
}

export function logError(error: Error, context?: Record<string, any>): void {
  logger.error('Error occurred', {
    message: error.message,
    stack: error.stack,
    ...context,
  });
}

export function logPerformance(operation: string, duration: number, metadata?: Record<string, any>): void {
  const level = duration > 1000 ? 'warn' : 'info';
  logger[level](`Performance: ${operation}`, { duration, ...metadata });
}
