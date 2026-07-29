/**
 * 支付提供商工厂
 *
 * 通过 PAYMENT_PROVIDER env 切换：
 *   - mock    → MockPaymentProvider（默认开发模式）
 *   - wechat  → WechatPayProvider
 *   - alipay  → AlipayProvider
 *   - unionpay → UnionPayProvider
 */
import { PaymentProvider } from './types';
import { MockPaymentProvider } from './mock_provider';
import { WechatPayProvider } from './wechat_provider';
import { AlipayProvider } from './alipay_provider';
import { UnionPayProvider } from './unionpay_provider';

let provider: PaymentProvider | null = null;

export function getPaymentProvider(): PaymentProvider {
  if (provider) return provider;

  const selected = (process.env.PAYMENT_PROVIDER || 'mock').toLowerCase();

  let instance: PaymentProvider;
  switch (selected) {
    case 'wechat':
      instance = new WechatPayProvider();
      break;
    case 'alipay':
      instance = new AlipayProvider();
      break;
    case 'unionpay':
      instance = new UnionPayProvider();
      break;
    case 'mock':
    default:
      instance = new MockPaymentProvider();
      break;
  }

  provider = instance;
  console.log(`[Payment] Provider initialized: ${instance.name} (${selected})`);
  return instance;
}

/** 方便测试时注入 mock provider */
export function setPaymentProvider(p: PaymentProvider): void {
  provider = p;
}

export { PaymentProvider } from './types';
export { MockPaymentProvider } from './mock_provider';
export { WechatPayProvider } from './wechat_provider';
export { AlipayProvider } from './alipay_provider';