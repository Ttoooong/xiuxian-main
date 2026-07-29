import db from '../../models/database';
import { v4 as uuidv4 } from 'uuid';
import { getOAuthProvider } from './oauth';
import { OAuthBinding } from './oauth/types';
import { auditService } from '../audit.service';
import { NotFoundError, ConflictError, ValidationError } from '../../utils/errors';
import { encrypt, blindIndex } from '../../utils/field-crypto';

export class OAuthService {
  // 第三方登录：用 code 换取用户信息，返回用户 ID（新建或已有）
  async login(provider: string, code: string): Promise<{ userId: string; isNewUser: boolean }> {
    const oauthProvider = getOAuthProvider(provider);
    const userInfo = await oauthProvider.getUserInfo(code);

    // 查 unionId 是否已绑定
    const binding = await db.get(
      'SELECT * FROM oauth_bindings WHERE provider = ? AND union_id = ?',
      [provider, userInfo.unionId]
    ) as OAuthBinding | null;

    if (binding) {
      // 已有绑定，更新信息
      await db.run(
        'UPDATE oauth_bindings SET name = ?, avatar = ?, updated_at = ? WHERE id = ?',
        [userInfo.name, userInfo.avatar || null, new Date().toISOString(), binding.id]
      );
      return { userId: binding.userId, isNewUser: false };
    }

    // 新用户：创建用户 + 绑定
    const userId = uuidv4();
    const now = new Date().toISOString();

    // 如果有手机号，查手机号是否已注册
    if (userInfo.phone) {
      const existingUser = await db.get('SELECT id FROM users WHERE phone_hash = ?', [blindIndex(userInfo.phone)]);
      if (existingUser) {
        // 绑定到已有账号
        await this.bindOAuth(existingUser.id, provider, userInfo);
        return { userId: existingUser.id, isNewUser: false };
      }
    }

    // 创建新用户
    await db.run(
      `INSERT INTO users (id, nickname, avatar, phone, email, phone_hash, email_hash, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        userId,
        userInfo.name,
        userInfo.avatar || null,
        userInfo.phone ? encrypt(userInfo.phone) : null,
        userInfo.email ? encrypt(userInfo.email) : null,
        blindIndex(userInfo.phone),
        blindIndex(userInfo.email),
        now,
        now,
      ]
    );

    // 创建绑定
    await this.bindOAuth(userId, provider, userInfo);

    return { userId, isNewUser: true };
  }

  // 绑定 OAuth（将第三方账号绑定到已有账号）
  async bindOAuth(userId: string, provider: string, userInfo: { unionId: string; openId: string; name: string; avatar?: string }): Promise<void> {
    // 检查是否已被其他账号绑定
    const existing = await db.get(
      'SELECT id FROM oauth_bindings WHERE provider = ? AND union_id = ?',
      [provider, userInfo.unionId]
    );
    if (existing) {
      throw new ConflictError('该第三方账号已被其他账号绑定');
    }

    const id = uuidv4();
    await db.run(
      `INSERT INTO oauth_bindings (id, user_id, provider, union_id, open_id, name, avatar, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, userId, provider, userInfo.unionId, userInfo.openId, userInfo.name, userInfo.avatar || null, new Date().toISOString(), new Date().toISOString()]
    );

    await auditService.log({ userId, action: 'oauth.bind', detail: `绑定${provider}账号` });
  }

  // 解绑 OAuth
  async unbindOAuth(userId: string, provider: string): Promise<void> {
    const binding = await db.get(
      'SELECT id FROM oauth_bindings WHERE user_id = ? AND provider = ?',
      [userId, provider]
    ) as OAuthBinding | null;

    if (!binding) {
      throw new NotFoundError('未绑定该第三方账号');
    }

    await db.run('DELETE FROM oauth_bindings WHERE id = ?', [binding.id]);

    await auditService.log({ userId, action: 'oauth.unbind', detail: `解绑${provider}账号` });
  }

  // 获取用户所有 OAuth 绑定
  async getUserBindings(userId: string): Promise<OAuthBinding[]> {
    return await db.all(
      'SELECT id, provider, union_id, name, avatar, created_at FROM oauth_bindings WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    ) as OAuthBinding[];
  }
}

export const oauthService = new OAuthService();