import { config } from '../config';

const sentryEnabled = config.nodeEnv === 'production' && process.env.SENTRY_DSN;

let Sentry: any = null;

try {
  Sentry = require('@sentry/node');
  if (sentryEnabled) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: config.nodeEnv,
      tracesSampleRate: 0.1,
      enabled: sentryEnabled,
      integrations: [
        new Sentry.Integrations.Http({ tracing: true }),
        new Sentry.Integrations.Express(),
      ],
    });
  }
} catch (e) {
  console.warn('Sentry not available, error tracking disabled');
}

export const sentry = Sentry;

export function captureException(error: Error, context?: Record<string, any>): void {
  if (sentryEnabled && Sentry) {
    Sentry.captureException(error, { extra: context });
  } else {
    console.error('Error captured:', error, context);
  }
}

export function captureMessage(message: string, level: string = 'info'): void {
  if (sentryEnabled && Sentry) {
    Sentry.captureMessage(message, level);
  } else {
    console.log(`[${level}] ${message}`);
  }
}

export function addBreadcrumb(message: string, data?: Record<string, any>): void {
  if (sentryEnabled && Sentry) {
    Sentry.addBreadcrumb({ message, data, timestamp: Date.now() / 1000 });
  }
}
