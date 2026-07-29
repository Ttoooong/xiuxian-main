/**
 * SMS 提供商工厂
 *
 * 通过 SMS_PROVIDER env 切换：
 *   - log    → LogSmsProvider（默认开发模式，仅日志输出）
 *   - mock   → MockSmsProvider（沙箱模式，可通过API查看验证码）
 *   - aliyun → AliyunSmsProvider
 *   - tencent → TencentSmsProvider
 */
import { SmsProvider } from './types';
import { LogSmsProvider } from './log_provider';
import { MockSmsProvider } from './mock_provider';
import { AliyunSmsProvider } from './aliyun_provider';
import { TencentSmsProvider } from './tencent_provider';

let provider: SmsProvider | null = null;

export function getSmsProvider(): SmsProvider {
  if (provider) return provider;

  const selected = (process.env.SMS_PROVIDER || 'log').toLowerCase();

  switch (selected) {
    case 'mock':
      provider = new MockSmsProvider();
      break;
    case 'aliyun':
      provider = new AliyunSmsProvider();
      break;
    case 'tencent':
      provider = new TencentSmsProvider();
      break;
    case 'log':
    default:
      provider = new LogSmsProvider();
      break;
  }

  console.log(`[SMS] Provider initialized: ${provider.name} (${selected})`);
  return provider;
}

export function setSmsProvider(p: SmsProvider): void {
  provider = p;
}

/** 测试用：清空 provider 缓存，强制下次 getSmsProvider() 重新读取 SMS_PROVIDER 环境变量 */
export function resetSmsProvider(): void {
  provider = null;
}