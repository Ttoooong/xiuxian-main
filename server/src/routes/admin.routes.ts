import { Router, NextFunction } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireAdmin, requirePermission } from '../middleware/rbac.middleware';
import { userRepository } from '../models/user.repository';
import { rbacRepository } from '../models/rbac.repository';
import { v4 as uuidv4 } from 'uuid';
import { ConflictError } from '../utils/errors';
import { validate, createRoleSchema, createPermissionSchema, assignRoleSchema, grantPermissionSchema } from '../validators';
import Joi from 'joi';

const updateUserAdminSchema = Joi.object({
  nickname: Joi.string().max(50).optional(),
  avatar: Joi.string().uri().max(255).optional().allow(null),
  status: Joi.number().integer().valid(0, 1, -1).optional(),
}).options({ stripUnknown: true });

const router = Router();

router.use(authMiddleware);

// 管理员引导：仅当系统中没有任何管理员时，允许当前用户成为第一个管理员
router.post('/bootstrap', (req, res, next: NextFunction) => {
  try {
    const userId = req.userId!;

    // 检查是否已有管理员
    const adminRole = rbacRepository.getAllRoles().find(r => r.name === 'admin');
    if (!adminRole) {
      return res.status(500).json({
        code: 500,
        message: '系统角色未初始化，请稍后重试',
        timestamp: Date.now(),
      });
    }

    // 原子检查+分配（防止并发创建多个管理员）
    const { withTransactionSync } = require('../models/database');

    withTransactionSync(() => {
      const totalUsers = userRepository.count();
      const allUsers = userRepository.findAll(totalUsers || 1, 0);
      const hasAdmin = allUsers.some(u => rbacRepository.hasRole(u.id, 'admin'));
      if (hasAdmin) {
        throw new ConflictError('系统已有管理员，无法重复引导');
      }

      rbacRepository.assignRole(userId, adminRole.id);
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

router.get('/users', (req, res, next: NextFunction) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
    const offset = parseInt(req.query.offset as string) || 0;

    const users = userRepository.findAll(limit, offset);
    const total = userRepository.count();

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

router.get('/users/:id', (req, res, next: NextFunction) => {
  try {
    const user = userRepository.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        code: 404,
        message: '用户不存在',
        timestamp: Date.now(),
      });
    }

    const roles = rbacRepository.getRoles(user.id);
    const permissions = rbacRepository.getPermissions(user.id);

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

router.patch('/users/:id', requirePermission('user:write'), validate(updateUserAdminSchema), (req, res, next: NextFunction) => {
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

    const user = userRepository.update(userId, updates);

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

router.delete('/users/:id', requirePermission('user:delete'), (req, res, next: NextFunction) => {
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
    if (rbacRepository.hasRole(targetId, 'admin')) {
      const allUsers = userRepository.findAll(userRepository.count() || 1, 0);
      const adminCount = allUsers.filter(u => rbacRepository.hasRole(u.id, 'admin')).length;
      if (adminCount <= 1) {
        return res.status(400).json({
          code: 400,
          message: '不能删除最后一个管理员',
          timestamp: Date.now(),
        });
      }
    }

    const success = userRepository.delete(targetId);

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

router.post('/users/:id/roles', validate(assignRoleSchema), (req, res, next: NextFunction) => {
  try {
    const { roleId } = req.body;

    rbacRepository.assignRole(req.params.id, roleId);

    res.json({
      code: 0,
      message: '角色分配成功',
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/users/:id/roles/:roleId', (req, res, next: NextFunction) => {
  try {
    // 防止移除最后一个管理员的角色
    const adminRole = rbacRepository.getAllRoles().find(r => r.name === 'admin');
    if (adminRole && req.params.roleId === adminRole.id && rbacRepository.hasRole(req.params.id, 'admin')) {
      const allUsers = userRepository.findAll(userRepository.count() || 1, 0);
      const adminCount = allUsers.filter(u => rbacRepository.hasRole(u.id, 'admin')).length;
      if (adminCount <= 1) {
        return res.status(400).json({
          code: 400,
          message: '不能移除最后一个管理员的角色',
          timestamp: Date.now(),
        });
      }
    }

    rbacRepository.removeRole(req.params.id, req.params.roleId);

    res.json({
      code: 0,
      message: '角色移除成功',
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/roles', (req, res, next: NextFunction) => {
  try {
    const roles = rbacRepository.getAllRoles();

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

router.get('/permissions', (req, res, next: NextFunction) => {
  try {
    const permissions = rbacRepository.getAllPermissions();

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

router.post('/roles', validate(createRoleSchema), (req, res, next: NextFunction) => {
  try {
    const { name, description } = req.body;

    const role = rbacRepository.createRole(name, description);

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

router.post('/permissions', validate(createPermissionSchema), (req, res, next: NextFunction) => {
  try {
    const { name, description } = req.body;

    const permission = rbacRepository.createPermission(name, description);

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

router.post('/roles/:roleId/permissions', validate(grantPermissionSchema), (req, res, next: NextFunction) => {
  try {
    const { permissionId } = req.body;

    rbacRepository.grantPermission(req.params.roleId, permissionId);

    res.json({
      code: 0,
      message: '权限授予成功',
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
