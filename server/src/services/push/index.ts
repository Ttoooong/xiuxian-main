/**
 * 推送提供商工厂
 *
 * 通过 PUSH_PROVIDER env 切换：
 *   - log     → LogPushProvider（默认开发模式）
 *   - fcm     → FcmPushProvider
 *   - apns    → ApnsPushProvider
 *   - jpush   → JPushProvider
 */
import { PushProvider } from './types';
import { LogPushProvider } from './log_provider';
import { FcmPushProvider } from './fcm_provider';
import { ApnsPushProvider } from './apns_provider';
import { JPushProvider } from './jpush_provider';

let provider: PushProvider | null = null;

export function getPushProvider(): PushProvider {
  if (provider) return provider;

  const selected = (process.env.PUSH_PROVIDER || 'log').toLowerCase();

  switch (selected) {
    case 'fcm':
      provider = new FcmPushProvider();
      break;
    case 'apns':
      provider = new ApnsPushProvider();
      break;
    case 'jpush':
      provider = new JPushProvider();
      break;
    case 'log':
    default:
      provider = new LogPushProvider();
      break;
  }

  console.log(`[Push] Provider initialized: ${provider.name} (${selected})`);
  return provider;
}

export function setPushProvider(p: PushProvider): void {
  provider = p;
}