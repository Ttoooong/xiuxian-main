// OAuth 第三方登录统一抽象层

export interface OAuthUserInfo {
  /** 第三方平台用户唯一 ID */
  unionId: string;
  /** 平台内 openId（可能和 unionId 相同） */
  openId: string;
  /** 昵称 */
  name: string;
  /** 头像 URL */
  avatar?: string;
  /** 手机号（微信授权可能返回） */
  phone?: string;
  /** 邮箱（Apple/Google 可能返回） */
  email?: string;
  /** 原始数据（审计用） */
  raw: unknown;
}

export interface OAuthProvider {
  readonly name: string;

  /** 用授权码换取用户信息 */
  getUserInfo(code: string): Promise<OAuthUserInfo>;

  /** 获取 OAuth 授权 URL */
  getAuthUrl(redirectUri: string, state?: string): string;
}

export interface OAuthBinding {
  id: string;
  userId: string;
  provider: string;
  unionId: string;
  openId: string;
  name: string;
  avatar: string | null;
  created_at: string;
}