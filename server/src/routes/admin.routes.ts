import { Router, NextFunction } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireAdmin, requirePermission } from '../middleware/rbac.middleware';
import { userRepository } from '../models/user.repository';
import { rbacRepository } from '../models/rbac.repository';
import { v4 as uuidv4 } from 'uuid';
import { ConflictError } from '../utils/errors';
import { validate, createRoleSchema, createPermissionSchema, assignRoleSchema, grantPermissionSchema } from '../validators';
import { auditService } from '../services/audit.service';
import { getPerformanceStats, getSystemMetrics, getDbPoolStats } from '../middleware/performance.middleware';
import Joi from 'joi';

const updateUserAdminSchema = Joi.object({
  nickname: Joi.string().max(50).optional(),
  avatar: Joi.string().uri().max(255).optional().allow(null),
  status: Joi.number().integer().valid(0, 1, -1).optional(),
}).options({ stripUnknown: true });

const router = Router();

router.use(authMiddleware);

// 管理员引导：仅当系统中没有任何管理员时，允许当前用户成为第一个管理员
router.post('/bootstrap', async (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;

    // 检查是否已有管理员
    const allRoles = await rbacRepository.getAllRoles();
    const adminRole = allRoles.find(r => r.name === 'admin');
    if (!adminRole) {
      return res.status(500).json({
        code: 500,
        message: '系统角色未初始化，请稍后重试',
        timestamp: Date.now(),
      });
    }

    // 原子检查+分配（防止并发创建多个管理员）
    const { withTransactionSync } = require('../models/database');

    await withTransactionSync(async () => {
      const totalUsers = await userRepository.count();
      const allUsers = await userRepository.findAll(totalUsers || 1, 0);
      const hasAdminResults = await Promise.all(allUsers.map(u => rbacRepository.hasRole(u.id, 'admin')));
      const hasAdmin = hasAdminResults.some(Boolean);
      if (hasAdmin) {
        throw new ConflictError('系统已有管理员，无法重复引导');
      }

      await rbacRepository.assignRole(userId, adminRole.id);
    });

    res.json({
      code: 0,
      message: '已成功设置为管理员',
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.use(requireAdmin);

router.get('/users', async (req, res, next: NextFunction) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
    const offset = parseInt(req.query.offset as string) || 0;

    const users = await userRepository.findAll(limit, offset);
    const total = await userRepository.count();

    // 脱敏：移除密码哈希
    const safeUsers = users.map(({ password_hash, ...rest }) => rest);

    res.json({
      code: 0,
      message: 'success',
      data: { users: safeUsers, total, limit, offset },
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/users/:id', async (req, res, next: NextFunction) => {
  try {
    const user = await userRepository.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        code: 404,
        message: '用户不存在',
        timestamp: Date.now(),
      });
    }

    const roles = await rbacRepository.getRoles(user.id);
    const permissions = await rbacRepository.getPermissions(user.id);

    // 脱敏：不返回密码哈希
    const { password_hash, ...safeUser } = user as any;

    res.json({
      code: 0,
      message: 'success',
      data: { user: safeUser, roles, permissions },
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/users/:id', requirePermission('user:write'), validate(updateUserAdminSchema), async (req, res, next: NextFunction) => {
  try {
    const userId = req.params.id;
    const { nickname, avatar, status } = req.body;

    const updates: any = {};
    if (nickname !== undefined) updates.nickname = nickname;
    if (avatar !== undefined) updates.avatar = avatar;
    if (status !== undefined && [0, 1, -1].includes(status)) updates.status = status;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        code: 400,
        message: '没有需要更新的字段',
        timestamp: Date.now(),
      });
    }

    const user = await userRepository.update(userId, updates);

    if (!user) {
      return res.status(404).json({
        code: 404,
        message: '用户不存在',
        timestamp: Date.now(),
      });
    }

    // 脱敏：移除密码哈希
    const { password_hash, ...safeUser } = user;

    res.json({
      code: 0,
      message: '更新成功',
      data: safeUser,
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/users/:id', requirePermission('user:delete'), async (req, res, next: NextFunction) => {
  try {
    const targetId = req.params.id;

    // 防止管理员删除自己
    if (targetId === req.userId) {
      return res.status(400).json({
        code: 400,
        message: '不能删除自己的账号',
        timestamp: Date.now(),
      });
    }

    // 防止删除最后一个管理员
    if (await rbacRepository.hasRole(targetId, 'admin')) {
      const totalUsers = await userRepository.count();
      const allUsers = await userRepository.findAll(totalUsers || 1, 0);
      const roleChecks = await Promise.all(allUsers.map(u => rbacRepository.hasRole(u.id, 'admin')));
      const adminCount = roleChecks.filter(Boolean).length;
      if (adminCount <= 1) {
        return res.status(400).json({
          code: 400,
          message: '不能删除最后一个管理员',
          timestamp: Date.now(),
        });
      }
    }

    const success = await userRepository.delete(targetId);

    if (!success) {
      return res.status(404).json({
        code: 404,
        message: '用户不存在',
        timestamp: Date.now(),
      });
    }

    res.json({
      code: 0,
      message: '删除成功',
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/users/:id/roles', validate(assignRoleSchema), async (req, res, next: NextFunction) => {
  try {
    const { roleId } = req.body;

    await rbacRepository.assignRole(req.params.id, roleId);

    res.json({
      code: 0,
      message: '角色分配成功',
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/users/:id/roles/:roleId', async (req, res, next: NextFunction) => {
  try {
    // 防止移除最后一个管理员的角色
    const allRoles = await rbacRepository.getAllRoles();
    const adminRole = allRoles.find(r => r.name === 'admin');
    if (adminRole && req.params.roleId === adminRole.id && await rbacRepository.hasRole(req.params.id, 'admin')) {
      const totalUsers = await userRepository.count();
      const allUsers = await userRepository.findAll(totalUsers || 1, 0);
      const roleChecks = await Promise.all(allUsers.map(u => rbacRepository.hasRole(u.id, 'admin')));
      const adminCount = roleChecks.filter(Boolean).length;
      if (adminCount <= 1) {
        return res.status(400).json({
          code: 400,
          message: '不能移除最后一个管理员的角色',
          timestamp: Date.now(),
        });
      }
    }

    await rbacRepository.removeRole(req.params.id, req.params.roleId);

    res.json({
      code: 0,
      message: '角色移除成功',
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/roles', async (req, res, next: NextFunction) => {
  try {
    const roles = await rbacRepository.getAllRoles();

    res.json({
      code: 0,
      message: 'success',
      data: roles,
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/permissions', async (req, res, next: NextFunction) => {
  try {
    const permissions = await rbacRepository.getAllPermissions();

    res.json({
      code: 0,
      message: 'success',
      data: permissions,
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/roles', validate(createRoleSchema), async (req, res, next: NextFunction) => {
  try {
    const { name, description } = req.body;

    const role = await rbacRepository.createRole(name, description);

    res.json({
      code: 0,
      message: '角色创建成功',
      data: role,
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/permissions', validate(createPermissionSchema), async (req, res, next: NextFunction) => {
  try {
    const { name, description } = req.body;

    const permission = await rbacRepository.createPermission(name, description);

    res.json({
      code: 0,
      message: '权限创建成功',
      data: permission,
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/roles/:roleId/permissions', validate(grantPermissionSchema), async (req, res, next: NextFunction) => {
  try {
    const { permissionId } = req.body;

    await rbacRepository.grantPermission(req.params.roleId, permissionId);

    res.json({
      code: 0,
      message: '权限授予成功',
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/audit', async (req, res, next: NextFunction) => {
  try {
    const { actorId, action, targetType, targetId, from, to } = req.query;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
    const offset = parseInt(req.query.offset as string) || 0;

    const result = await auditService.query({
      actorId: actorId as string | undefined,
      action: action as string | undefined,
      targetType: targetType as string | undefined,
      targetId: targetId as string | undefined,
      from: from as string | undefined,
      to: to as string | undefined,
      limit,
      offset,
    });

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

// 性能监控（管理员）
router.get('/performance', requirePermission('admin'), async (_req, res, next: NextFunction) => {
  try {
    const stats = getPerformanceStats();
    const system = getSystemMetrics();
    const dbPool = getDbPoolStats();

    res.json({
      code: 0,
      data: {
        stats,
        system,
        dbPool,
      },
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
