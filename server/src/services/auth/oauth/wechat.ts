import axios from 'axios';
import { OAuthProvider, OAuthUserInfo } from './types';
import { config } from '../../../config';
import { logger } from '../../../utils/logger';

/**
 * 微信登录（网页/移动 OAuth）— 真接入实现
 *
 * 文档：https://developers.weixin.qq.com/doc/oplatform/Website_App/Wechat_Login/Wechat_Login.html
 *
 * 流程：
 * 1. 前端调 getAuthUrl → 引导用户授权
 * 2. 用户授权后跳回 redirect_uri?code=...&state=...
 * 3. 后端 getUserInfo(code) → access_token + userinfo
 * 4. unionid 是用户在所有微信应用下的统一标识（必须同主体绑定）
 */

interface WechatAccessTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  openid: string;
  scope: string;
  unionid?: string;
  errcode?: number;
  errmsg?: string;
}

interface WechatUserInfoResponse {
  openid: string;
  nickname: string;
  sex: number;
  province: string;
  city: string;
  country: string;
  headimgurl: string;
  privilege: string[];
  unionid?: string;
  errcode?: number;
  errmsg?: string;
}

export class WechatOAuthProvider implements OAuthProvider {
  readonly name = 'wechat';
  private appId: string;
  private appSecret: string;

  constructor() {
    this.appId = config.oauth.wechat.appId;
    this.appSecret = config.oauth.wechat.appSecret;
  }

  isConfigured(): boolean {
    return !!(this.appId && this.appSecret);
  }

  getAuthUrl(redirectUri: string, state?: string): string {
    // 微信 OAuth 授权页（网页应用）
    return `https://open.weixin.qq.com/connect/oauth2/authorize?appid=${encodeURIComponent(this.appId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=snsapi_userinfo&state=${encodeURIComponent(state || '')}#wechat_redirect`;
  }

  async getUserInfo(code: string): Promise<OAuthUserInfo> {
    if (!this.isConfigured()) {
      // Mock 模式（开发/沙箱）
      return {
        unionId: `mock_wx_union_${code.slice(0, 8)}`,
        openId: `mock_wx_open_${code.slice(0, 8)}`,
        name: `微信用户_${code.slice(0, 4)}`,
        raw: { code, mock: true },
      };
    }

    // 1. code → access_token
    const tokenUrl = `https://api.weixin.qq.com/sns/oauth2/access_token?appid=${encodeURIComponent(this.appId)}&secret=${encodeURIComponent(this.appSecret)}&code=${encodeURIComponent(code)}&grant_type=authorization_code`;
    const tokenRes = await axios.get<WechatAccessTokenResponse>(tokenUrl, { timeout: 10000 });
    if (tokenRes.data.errcode) {
      throw new Error(`微信 access_token 失败: ${tokenRes.data.errcode} ${tokenRes.data.errmsg}`);
    }

    const { access_token, openid, unionid } = tokenRes.data;
    const finalUnionId = unionid || `wx_no_unionid_${openid}`;

    // 2. access_token → userinfo（仅在 scope=snsapi_userinfo 时可用）
    try {
      const userRes = await axios.get<WechatUserInfoResponse>(
        `https://api.weixin.qq.com/sns/userinfo?access_token=${encodeURIComponent(access_token)}&openid=${encodeURIComponent(openid)}&lang=zh_CN`,
        { timeout: 10000 }
      );
      if (userRes.data.errcode) {
        // 40125: invalid access_token（可能 scope 不是 snsapi_userinfo）— 用 openid 作为昵称占位
        logger.warn(`[OAuth][wechat] userinfo failed: ${userRes.data.errcode} ${userRes.data.errmsg}; fallback to openid`);
        return {
          unionId: finalUnionId,
          openId: openid,
          name: `微信用户${openid.slice(-4)}`,
          raw: { access_token, openid, unionid: finalUnionId, fallback: true },
        };
      }

      return {
        unionId: userRes.data.unionid || finalUnionId,
        openId: openid,
        name: userRes.data.nickname || `微信用户${openid.slice(-4)}`,
        avatar: userRes.data.headimgurl,
        raw: userRes.data,
      };
    } catch (err: any) {
      logger.error(`[OAuth][wechat] userinfo error: ${err.message}`);
      return {
        unionId: finalUnionId,
        openId: openid,
        name: `微信用户${openid.slice(-4)}`,
        raw: { access_token, openid, unionid: finalUnionId, error: err.message },
      };
    }
  }
}