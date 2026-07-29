import { config } from '../config';

const sentryEnabled: boolean = config.nodeEnv === 'production' && !!process.env.SENTRY_DSN;

let Sentry: any = null;

try {
  Sentry = require('@sentry/node');
  if (sentryEnabled) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: config.nodeEnv,
      tracesSampleRate: 0.1,
      release: process.env.GIT_SHA || undefined,
      enabled: true,
      integrations: [
        new Sentry.Integrations.Http({ tracing: true }),
        new Sentry.Integrations.Express(),
      ],
      // PII 过滤：beforeSend 在事件发送前脱敏敏感字段
      beforeSend(event: any) {
        if (event?.request?.data) {
          try {
            const data = typeof event.request.data === 'string'
              ? JSON.parse(event.request.data)
              : event.request.data;
            if (data.password) data.password = '[REDACTED]';
            if (data.phone) data.phone = data.phone.slice(0, 3) + '****' + data.phone.slice(-4);
            if (data.token) data.token = '[REDACTED]';
            if (data.refreshToken) data.refreshToken = '[REDACTED]';
            if (data.newPassword) data.newPassword = '[REDACTED]';
            event.request.data = JSON.stringify(data);
          } catch {
            // 解析失败则跳过脱敏
          }
        }

        // 脱敏 URL 中的 token 参数
        if (event?.request?.url) {
          event.request.url = event.request.url.replace(/token=[^&]+/g, 'token=[REDACTED]');
        }

        // 脱敏用户信息中的手机号
        if (event?.user?.phone) {
          event.user.phone = event.user.phone.slice(0, 3) + '****' + event.user.phone.slice(-4);
        }

        return event;
      },
    });
  }
} catch (e) {
  console.warn('Sentry not available, error tracking disabled');
}

export function captureException(error: Error, context?: Record<string, any>): void {
  if (sentryEnabled && Sentry) {
    Sentry.captureException(error, { extra: context });
  } else {
    console.error('Error captured:', error, context);
  }
}

export function addBreadcrumb(message: string, data?: Record<string, any>): void {
  if (sentryEnabled && Sentry) {
    Sentry.addBreadcrumb({ message, data, timestamp: Date.now() / 1000 });
  }
}

export function setUserContext(userId: string, extra?: Record<string, any>): void {
  if (sentryEnabled && Sentry) {
    Sentry.setUser({ id: userId, ...extra });
  }
}

export function clearUserContext(): void {
  if (sentryEnabled && Sentry) {
    Sentry.setUser(null);
  }
}

// 检查 Sentry 是否启用
export function isSentryEnabled(): boolean {
  return !!(sentryEnabled && Sentry !== null);
}