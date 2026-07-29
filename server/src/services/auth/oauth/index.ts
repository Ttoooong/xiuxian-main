/**
 * OAuth 提供商工厂
 */
import { OAuthProvider } from './types';
import { WechatOAuthProvider } from './wechat';
import { AppleOAuthProvider } from './apple';
import { GoogleOAuthProvider } from './google';

const providers = new Map<string, OAuthProvider>([
  ['wechat', new WechatOAuthProvider()],
  ['apple', new AppleOAuthProvider()],
  ['google', new GoogleOAuthProvider()],
]);

export function getOAuthProvider(providerName: string): OAuthProvider {
  const p = providers.get(providerName);
  if (!p) {
    throw new Error(`不支持的 OAuth 提供商: ${providerName}（支持: wechat, apple, google）`);
  }
  return p;
}

export { OAuthProvider } from './types';
export { WechatOAuthProvider } from './wechat';
export { AppleOAuthProvider } from './apple';
export { GoogleOAuthProvider } from './google';