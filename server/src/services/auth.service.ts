import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import { config } from '../config';
import { userRepository, User } from '../models/user.repository';
import { tokenBlacklistRepository } from '../models/token-blacklist.repository';
import { UnauthorizedError, ForbiddenError, ConflictError } from '../utils/errors';

export interface RegisterData {
  username: string;
  password: string;
  nickname?: string;
  phone?: string;
  email?: string;
}

export interface LoginData {
  username: string;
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
  // 用户注册
  async register(data: RegisterData): Promise<LoginResult> {
    // 检查用户名是否已存在
    const existingUser = userRepository.findByUsername(data.username);
    if (existingUser) {
      throw new ConflictError('用户名已存在');
    }

    // 检查手机号是否已存在
    if (data.phone) {
      const existingPhone = userRepository.findByPhone(data.phone);
      if (existingPhone) {
        throw new ConflictError('手机号已被注册');
      }
    }

    // 检查邮箱是否已存在
    if (data.email) {
      const existingEmail = userRepository.findByEmail(data.email);
      if (existingEmail) {
        throw new ConflictError('邮箱已被注册');
      }
    }

    // 密码加密
    const passwordHash = await bcrypt.hash(data.password, 10);

    // 创建用户
    const user = userRepository.create({
      username: data.username,
      password_hash: passwordHash,
      nickname: data.nickname,
      phone: data.phone,
      email: data.email,
    });

    // 创建用户修仙数据
    userRepository.createCultivation(user.id);

    // 生成 token
    const tokens = this.generateTokens(user.id);

    // 移除密码返回
    const { password_hash, ...userWithoutPassword } = user;
    return { user: userWithoutPassword, tokens };
  }

  // 用户登录
  async login(data: LoginData): Promise<LoginResult> {
    // 查找用户
    const user = userRepository.findByUsername(data.username);
    if (!user) {
      throw new UnauthorizedError('用户名或密码错误');
    }

    // 验证密码
    const isValid = await bcrypt.compare(data.password, user.password_hash);
    if (!isValid) {
      throw new UnauthorizedError('用户名或密码错误');
    }

    // 检查用户状态
    if (user.status !== 1) {
      throw new ForbiddenError('账号已被禁用');
    }

    // 生成 token
    const tokens = this.generateTokens(user.id);

    // 移除密码返回
    const { password_hash, ...userWithoutPassword } = user;
    return { user: userWithoutPassword, tokens };
  }

  // 刷新 token
  refreshToken(refreshToken: string): AuthTokens {
    try {
      const decoded = jwt.verify(refreshToken, config.jwt.secret) as { userId: string; jti?: string; type?: string };
      
      if (decoded.type !== 'refresh') {
        throw new Error('无效的刷新令牌');
      }

      if (decoded.jti && this.isTokenBlacklisted(decoded.jti)) {
        throw new Error('Token 已失效，请重新登录');
      }

      return this.generateTokens(decoded.userId);
    } catch (error) {
      if (error instanceof Error && error.message.includes('Token 已失效')) {
        throw error;
      }
      throw new Error('无效的刷新令牌');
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
  verifyToken(token: string): { userId: string; jti?: string } {
    try {
      const decoded = jwt.verify(token, config.jwt.secret) as { userId: string; jti?: string };
      return decoded;
    } catch (error) {
      throw new Error('无效的访问令牌');
    }
  }

  // 退出登录，将 token 加入黑名单
  logout(token: string): void {
    try {
      const decoded = jwt.decode(token) as { userId: string; jti?: string; exp?: number };
      if (decoded.jti && decoded.exp) {
        tokenBlacklistRepository.add(decoded.jti, decoded.userId, decoded.exp);
      }
    } catch (error) {
      console.error('Logout error:', error);
    }
  }

  // 检查 token 是否在黑名单中
  isTokenBlacklisted(jti: string): boolean {
    return tokenBlacklistRepository.isBlacklisted(jti);
  }

  // 解析过期时间字符串
  private parseExpiresIn(expiresIn: string): number {
    const match = expiresIn.match(/^(\d+)([hdm])$/);
    if (!match) return 7200; // 默认 2 小时

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 'h': return value * 3600;
      case 'd': return value * 86400;
      case 'm': return value * 60;
      default: return 7200;
    }
  }
}

export const authService = new AuthService();
