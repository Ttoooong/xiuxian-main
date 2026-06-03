import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { registerSchema, loginSchema, updateUserSchema, validate } from '../validators';
import { userRepository } from '../models/user.repository';
import { setSessionCookie, clearSessionCookie } from '../middleware/auth.middleware';
import db from '../models/database';

export class AuthController {
  // 用户注册
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.register(req.body);

      // 设置 Cookie
      setSessionCookie(res, result.tokens.accessToken);

      res.status(201).json({
        code: 0,
        message: '注册成功',
        data: {
          user: result.user,
          token: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          expiresIn: result.tokens.expiresIn,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 用户登录
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.login(req.body);

      // 设置 Cookie（自动登录用）
      setSessionCookie(res, result.tokens.accessToken);

      res.json({
        code: 0,
        message: '登录成功',
        data: {
          user: result.user,
          token: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          expiresIn: result.tokens.expiresIn,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 退出登录
  logout(req: Request, res: Response, next: NextFunction): void {
    try {
      // 从 Authorization header 获取
      let token: string | undefined;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      }

      // 从 body 获取 refresh token
      const refreshToken = req.body?.refreshToken;

      // 使用 auth middleware 解析的 tokenJti 直接黑名单（覆盖 cookie 认证场景）
      if (req.tokenJti && req.userId) {
        const { tokenBlacklistRepository } = require('../models/token-blacklist.repository');
        const exp = req.tokenExp || Math.floor(Date.now() / 1000) + 86400;
        tokenBlacklistRepository.add(req.tokenJti, req.userId, exp);
        if (refreshToken) {
          authService.logout('', refreshToken);
        }
      } else if (token) {
        authService.logout(token, refreshToken);
      } else if (refreshToken) {
        authService.logout('', refreshToken);
      }

      clearSessionCookie(res);

      res.json({
        code: 0,
        message: '已退出登录',
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 刷新 Token
  refreshToken(req: Request, res: Response, next: NextFunction): void {
    try {
      const { refreshToken } = req.body;
      
      if (!refreshToken) {
        res.status(400).json({
          code: 400,
          message: '缺少刷新令牌',
          timestamp: Date.now(),
        });
        return;
      }

      const tokens = authService.refreshToken(refreshToken);
      
      res.json({
        code: 0,
        message: '令牌刷新成功',
        data: tokens,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取当前用户信息
  getCurrentUser(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const user = userRepository.findById(userId);

      if (!user) {
        res.status(404).json({
          code: 404,
          message: '用户不存在',
          timestamp: Date.now(),
        });
        return;
      }

      const cultivation = userRepository.getCultivation(userId);
      const { password_hash, ...userWithoutPassword } = user;

      // 查询今日真气和步数
      const today = new Date().toISOString().split('T')[0];
      const dailyRecord = db.get(
        'SELECT COALESCE(qi_earned, 0) as qi_earned, COALESCE(steps, 0) as steps FROM daily_qi_records WHERE user_id = ? AND record_date = ?',
        [userId, today]
      ) as { qi_earned: number; steps: number } | null;

      // 查询总步数
      const totalStepsResult = db.get(
        'SELECT COALESCE(SUM(steps), 0) as total FROM daily_qi_records WHERE user_id = ?',
        [userId]
      ) as { total: number };

      // 境界加成倍率：每境界增加5%
      const realmMultiplier = 1.0 + (cultivation?.realm_level ?? 0) * 0.05;

      // 构造前端期望的扁平化数据结构
      const realm = cultivation ? {
        id: cultivation.realm_level,
        name: cultivation.realm_name,
        level: cultivation.realm_level,
        multiplier: realmMultiplier,
      } : null;

      res.json({
        code: 0,
        message: 'success',
        data: {
          ...userWithoutPassword,
          realm,
          true_qi: dailyRecord?.qi_earned ?? 0,
          total_qi: cultivation?.total_qi ?? 0,
          current_qi: cultivation?.current_qi ?? 0,
          total_steps: totalStepsResult?.total ?? 0,
          daily_steps: dailyRecord?.steps ?? 0,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 更新用户信息
  updateUser(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;

      // 检查手机号/邮箱唯一性
      const { phone, email } = req.body;
      if (phone) {
        const existing = userRepository.findByPhone(phone);
        if (existing && existing.id !== userId) {
          res.status(409).json({ code: 409, message: '手机号已被使用', timestamp: Date.now() });
          return;
        }
      }
      if (email) {
        const existing = userRepository.findByEmail(email);
        if (existing && existing.id !== userId) {
          res.status(409).json({ code: 409, message: '邮箱已被使用', timestamp: Date.now() });
          return;
        }
      }

      const updatedUser = userRepository.update(userId, req.body);
      
      if (!updatedUser) {
        res.status(404).json({
          code: 404,
          message: '用户不存在',
          timestamp: Date.now(),
        });
        return;
      }

      const { password_hash, ...userWithoutPassword } = updatedUser;
      
      res.json({
        code: 0,
        message: '更新成功',
        data: userWithoutPassword,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 删除用户
  deleteUser(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const success = userRepository.delete(userId);
      
      if (!success) {
        res.status(404).json({
          code: 404,
          message: '用户不存在',
          timestamp: Date.now(),
        });
        return;
      }
      
      clearSessionCookie(res);
      res.json({
        code: 0,
        message: '账号已删除',
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
