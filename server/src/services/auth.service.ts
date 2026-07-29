import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import { config } from '../config';
import { userRepository, User } from '../models/user.repository';
import { tokenBlacklistRepository } from '../models/token-blacklist.repository';
import { loginAttemptRepository } from '../models/login-attempt.repository';
import { rbacRepository } from '../models/rbac.repository';
import { AppError, UnauthorizedError, ForbiddenError, ConflictError, NotFoundError, TooManyRequestsError } from '../utils/errors';

export interface RegisterData {
  phone: string;
  password: string;
  nickname?: string;
  username?: string;
  email?: string;
  code?: string;
}

export interface LoginData {
  phone: string;
  password: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface LoginResult {
  user: Omit<User, 'password_hash'>;
  tokens: AuthTokens;
}

export class AuthService {
  // 用户注册（手机号注册）
  async register(data: RegisterData): Promise<LoginResult> {
    // 检查手机号是否已存在
    const existingPhone = await userRepository.findByPhone(data.phone);
    if (existingPhone) {
      throw new ConflictError('手机号已被注册');
    }

    // 自动生成用户名（如果未提供）
    const username = data.username || `user_${data.phone}`;

    // 检查用户名是否已存在
    const existingUser = await userRepository.findByUsername(username);
    if (existingUser) {
      throw new ConflictError('用户名已存在');
    }

    // 检查邮箱是否已存在
    if (data.email) {
      const existingEmail = await userRepository.findByEmail(data.email);
      if (existingEmail) {
        throw new ConflictError('邮箱已被注册');
      }
    }

    // 密码加密
    const passwordHash = await bcrypt.hash(data.password, 10);

    // 创建用户
    let user;
    try {
      user = await userRepository.create({
        username,
        password_hash: passwordHash,
        nickname: data.nickname || `修仙者${data.phone.slice(-4)}`,
        phone: data.phone,
        email: data.email,
      });
    } catch (err: any) {
      if (err.message?.includes('duplicate key') || err.message?.includes('unique constraint')) {
        if (err.message.includes('users_phone') || err.message.includes('users.phone')) {
          throw new ConflictError('手机号已被注册');
        } else if (err.message.includes('users_username') || err.message.includes('users.username')) {
          throw new ConflictError('用户名已存在');
        } else if (err.message.includes('users_email') || err.message.includes('users.email')) {
          throw new ConflictError('邮箱已被注册');
        }
        throw new ConflictError('注册信息与已有账户冲突');
      }
      throw err;
    }

    // 创建用户修仙数据
    await userRepository.createCultivation(user.id);

    // 分配默认用户角色
    const allRoles = await rbacRepository.getAllRoles();
    const userRole = allRoles.find(r => r.name === 'user');
    if (userRole) {
      await rbacRepository.assignRole(user.id, userRole.id);
    }

    // 生成 token
    const tokens = this.generateTokens(user.id);

    // 移除密码返回
    const { password_hash, ...userWithoutPassword } = user;
    return { user: userWithoutPassword, tokens };
  }

  // 用户登录（手机号登录）
  async login(data: LoginData): Promise<LoginResult> {
    // 先检查是否已被锁定（在校验密码之前，避免锁定期间继续消耗计数）
    const lockStatus = await loginAttemptRepository.getLockStatus(data.phone);
    if (lockStatus.locked) {
      const minutes = Math.ceil(lockStatus.remainingSeconds / 60);
      throw new TooManyRequestsError(`账号已被锁定，请 ${minutes} 分钟后再试`);
    }

    // 按手机号查找用户
    const user = await userRepository.findByPhone(data.phone);
    if (!user) {
      // 执行 dummy bcrypt.compare 防止时序侧信道枚举已注册手机号
      await bcrypt.compare(data.password, '$2b$10$invalidhashthatdoesnotmatchanyrealhashxxxxxxxxxxxxxxxxxxxxxx');
      // 对不存在的手机号同样计数，防止用锁定行为反推账号是否存在
      await this.registerFailedAttempt(data.phone);
      throw new UnauthorizedError('手机号或密码错误');
    }

    // 验证密码
    const isValid = await bcrypt.compare(data.password, user.password_hash);
    if (!isValid) {
      const result = await loginAttemptRepository.recordFailure(data.phone);
      if (result.locked) {
        const minutes = Math.ceil(result.remainingSeconds / 60);
        throw new TooManyRequestsError(`密码错误次数过多，账号已锁定，请 ${minutes} 分钟后再试`);
      }
      throw new UnauthorizedError(`手机号或密码错误，还可尝试 ${result.remainingAttempts} 次`);
    }

    // 检查用户状态
    if (user.status !== 1) {
      throw new ForbiddenError('账号已被禁用');
    }

    // 登录成功：清除失败计数
    await loginAttemptRepository.clear(data.phone);

    // 生成 token
    const tokens = this.generateTokens(user.id);

    // 移除密码返回
    const { password_hash, ...userWithoutPassword } = user;
    return { user: userWithoutPassword, tokens };
  }

  /** 记录一次失败尝试；锁定错误直接抛出，其余静默 */
  private async registerFailedAttempt(identifier: string): Promise<void> {
    const result = await loginAttemptRepository.recordFailure(identifier);
    if (result.locked) {
      const minutes = Math.ceil(result.remainingSeconds / 60);
      throw new TooManyRequestsError(`尝试次数过多，账号已锁定，请 ${minutes} 分钟后再试`);
    }
  }

  // 用户登录（通过用户ID，用于OAuth第三方登录）
  async loginById(userId: string): Promise<AuthTokens> {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedError('用户不存在');
    }
    if (user.status !== 1) {
      throw new ForbiddenError('账号已被禁用');
    }
    return this.generateTokens(user.id);
  }

  // 刷新 token
  async refreshToken(refreshToken: string): Promise<AuthTokens> {
    try {
      const decoded = jwt.verify(refreshToken, config.jwt.secret) as { userId: string; jti?: string; type?: string; exp?: number };

      if (decoded.type !== 'refresh') {
        throw new UnauthorizedError('无效的刷新令牌');
      }

      if (decoded.jti && (await this.isTokenBlacklisted(decoded.jti))) {
        throw new UnauthorizedError('Token 已失效，请重新登录');
      }

      // 旧 refresh token 轮换：使用后立即作废，防止被盗 token 持续有效
      if (decoded.jti && decoded.exp) {
        await tokenBlacklistRepository.add(decoded.jti, decoded.userId, decoded.exp);
      }

      return this.generateTokens(decoded.userId);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new UnauthorizedError('无效的刷新令牌');
    }
  }

  // 生成 token
  generateTokens(userId: string): AuthTokens {
    const accessExpiresIn = this.parseExpiresIn(config.jwt.expiresIn);
    const refreshExpiresIn = this.parseExpiresIn(config.jwt.refreshExpiresIn);

    const accessJti = uuidv4();
    const refreshJti = uuidv4();

    const accessToken = jwt.sign(
      { userId, jti: accessJti },
      config.jwt.secret,
      { expiresIn: accessExpiresIn }
    );

    const refreshToken = jwt.sign(
      { userId, jti: refreshJti, type: 'refresh' },
      config.jwt.secret,
      { expiresIn: refreshExpiresIn }
    );

    return { accessToken, refreshToken, expiresIn: accessExpiresIn };
  }

  // 验证 token
  verifyToken(token: string): { userId: string; jti?: string; exp?: number } {
    try {
      const decoded = jwt.verify(token, config.jwt.secret) as { userId: string; jti?: string; exp?: number };
      return decoded;
    } catch (error) {
      throw new UnauthorizedError('无效的访问令牌');
    }
  }

  // 退出登录，将 token 和 refresh token 加入黑名单
  async logout(token: string, refreshToken?: string): Promise<void> {
    try {
      const decoded = jwt.verify(token, config.jwt.secret) as { userId: string; jti?: string; exp?: number };
      if (decoded.jti && decoded.exp) {
        await tokenBlacklistRepository.add(decoded.jti, decoded.userId, decoded.exp);
      }
    } catch (error) {
      // token 已无效，无需加入黑名单
    }

    // 同时将 refresh token 加入黑名单
    if (refreshToken) {
      try {
        const decoded = jwt.verify(refreshToken, config.jwt.secret) as { userId: string; jti?: string; exp?: number };
        if (decoded.jti && decoded.exp) {
          await tokenBlacklistRepository.add(decoded.jti, decoded.userId, decoded.exp);
        }
      } catch (error) {
        // token 已无效，无需加入黑名单
      }
    }
  }

  // 检查 token 是否在黑名单中
  async isTokenBlacklisted(jti: string): Promise<boolean> {
    return await tokenBlacklistRepository.isBlacklisted(jti);
  }

  // 解析过期时间字符串
  private parseExpiresIn(expiresIn: string): number {
    const match = expiresIn.match(/^(\d+)([hdms])$/);
    if (!match) return 7200; // 默认 2 小时

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 'h': return value * 3600;
      case 'd': return value * 86400;
      case 'm': return value * 60;
      case 's': return value;
      default: return 7200;
    }
  }
}

export const authService = new AuthService();
