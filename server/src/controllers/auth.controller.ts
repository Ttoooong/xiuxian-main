import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { registerSchema, loginSchema, updateUserSchema, validate } from '../validators';
import { userRepository } from '../models/user.repository';
import { setSessionCookie, clearSessionCookie } from '../middleware/auth.middleware';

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
      // 获取 token 并加入黑名单
      let token: string | undefined;

      // 从 Authorization header 获取
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      }

      // 如果有 token，加入黑名单
      if (token) {
        authService.logout(token);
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
      
      res.json({
        code: 0,
        message: 'success',
        data: {
          ...userWithoutPassword,
          cultivation,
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
