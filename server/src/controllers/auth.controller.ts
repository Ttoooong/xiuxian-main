import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { registerSchema, loginSchema, updateUserSchema, validate } from '../validators';
import { userRepository } from '../models/user.repository';
import { setSessionCookie, clearSessionCookie } from '../middleware/auth.middleware';
import db from '../models/database';
import { assertSafeIdentifier } from '../utils/sql-safety';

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
  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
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
        await tokenBlacklistRepository.add(req.tokenJti, req.userId, exp);
        if (refreshToken) {
          await authService.logout('', refreshToken);
        }
      } else if (token) {
        await authService.logout(token, refreshToken);
      } else if (refreshToken) {
        await authService.logout('', refreshToken);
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
  async refreshToken(req: Request, res: Response, next: NextFunction): Promise<void> {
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

      const tokens = await authService.refreshToken(refreshToken);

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
  async getCurrentUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.userId!;
      const user = await userRepository.findById(userId);

      if (!user) {
        res.status(404).json({
          code: 404,
          message: '用户不存在',
          timestamp: Date.now(),
        });
        return;
      }

      const cultivation = await userRepository.getCultivation(userId);
      const { password_hash, ...userWithoutPassword } = user;

      // 查询今日真气和步数
      const today = new Date().toISOString().split('T')[0];
      const dailyRecord = await db.get(
        'SELECT COALESCE(qi_earned, 0) as qi_earned, COALESCE(steps, 0) as steps FROM daily_qi_records WHERE user_id = ? AND record_date = ?',
        [userId, today]
      ) as { qi_earned: number; steps: number } | null;

      // 查询总步数
      const totalStepsResult = await db.get(
        'SELECT COALESCE(SUM(steps), 0) as total FROM daily_qi_records WHERE user_id = ?',
        [userId]
      ) as { total: string } | null;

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
          total_steps: parseInt(totalStepsResult?.total ?? '0', 10),
          daily_steps: dailyRecord?.steps ?? 0,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 更新用户信息
  async updateUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.userId!;

      // 字段白名单：仅允许更新可编辑的公开字段
      const { phone, email, nickname, avatar, bio } = req.body;
      const safeUpdates: Record<string, unknown> = {};
      if (phone !== undefined) safeUpdates.phone = phone;
      if (email !== undefined) safeUpdates.email = email;
      if (nickname !== undefined) safeUpdates.nickname = nickname;
      if (avatar !== undefined) safeUpdates.avatar = avatar;
      if (bio !== undefined) safeUpdates.bio = bio;

      // 检查手机号/邮箱唯一性
      if (phone) {
        const existing = await userRepository.findByPhone(phone);
        if (existing && existing.id !== userId) {
          res.status(409).json({ code: 409, message: '手机号已被使用', timestamp: Date.now() });
          return;
        }
      }
      if (email) {
        const existing = await userRepository.findByEmail(email);
        if (existing && existing.id !== userId) {
          res.status(409).json({ code: 409, message: '邮箱已被使用', timestamp: Date.now() });
          return;
        }
      }

      const updatedUser = await userRepository.update(userId, safeUpdates);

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
  async deleteUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.userId!;

      // 撤销该用户所有未过期 token（必须在删库前完成，避免悬挂 token 继续访问）
      const { tokenBlacklistRepository } = require('../models/token-blacklist.repository');
      await tokenBlacklistRepository.revokeUserTokens(userId);

      const success = await userRepository.delete(userId);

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

  // GDPR / 个保法: 导出用户全部个人数据
  async exportUserData(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.userId!;
      const user = await userRepository.findById(userId);
      if (!user) {
        res.status(404).json({ code: 404, message: '用户不存在', timestamp: Date.now() });
        return;
      }

      // Pull all user-related data via parameterized queries. Field names map
      // to the public tables; this is the single source of truth for what is
      // considered "personal data" for the export payload.
      const tables = [
        'cultivation',
        'daily_qi_records',
        'health_sync_records',
        'user_achievements',
        'user_tasks',
        'friends',
        'friend_requests',
        'chat_messages',
        'chat_rooms',
        'orders',
        'feedback',
        'notifications',
      ];

      const exportData: Record<string, unknown[]> = {};
      for (const table of tables) {
        try {
          assertSafeIdentifier(table, 'table name'); // T1.8：白名单校验，防 SQL 注入
          const rows = await db.all(
            `SELECT * FROM ${table} WHERE user_id = ?`,
            [userId],
          );
          exportData[table] = rows as unknown[];
        } catch (e) {
          // 表可能不存在 / 标识符非法；记录为空数组以提示导出方
          exportData[table] = [];
        }
      }

      const { password_hash, ...userSafe } = user;
      res.json({
        code: 0,
        message: 'ok',
        data: {
          exported_at: new Date().toISOString(),
          schema_version: '1.0',
          profile: userSafe,
          records: exportData,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // GDPR / 个保法: 永久删除账号及全部关联数据（带二次确认）
  async gdprDeleteUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.userId!;
      const { confirmation } = req.body ?? {};

      if (confirmation !== 'DELETE_MY_ACCOUNT_PERMANENTLY') {
        res.status(400).json({
          code: 400,
          message: '请提供正确的确认字符串',
          timestamp: Date.now(),
        });
        return;
      }

      // 先撤销 token，再删除数据，最后清除会话 Cookie
      const { tokenBlacklistRepository } = require('../models/token-blacklist.repository');
      await tokenBlacklistRepository.revokeUserTokens(userId);

      const tables = [
        'cultivation',
        'daily_qi_records',
        'health_sync_records',
        'user_achievements',
        'user_tasks',
        'friends',
        'friend_requests',
        'chat_messages',
        'chat_room_members',
        'orders',
        'feedback',
        'notifications',
        'settings',
      ];
      for (const table of tables) {
        try {
          assertSafeIdentifier(table, 'table name'); // T1.8：白名单校验，防 SQL 注入
          await db.run(`DELETE FROM ${table} WHERE user_id = ?`, [userId]);
        } catch {
          // 表可能不存在 / 标识符非法，继续
        }
      }

      const success = await userRepository.delete(userId);
      if (!success) {
        res.status(404).json({ code: 404, message: '用户不存在', timestamp: Date.now() });
        return;
      }

      clearSessionCookie(res);
      res.json({
        code: 0,
        message: '账号及全部数据已永久删除',
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
