import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireAdmin, requirePermission } from '../middleware/rbac.middleware';
import { userRepository } from '../models/user.repository';
import { rbacRepository } from '../models/rbac.repository';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

router.use(authMiddleware);
router.use(requireAdmin);

router.get('/users', (req, res) => {
  const limit = parseInt(req.query.limit as string) || 50;
  const offset = parseInt(req.query.offset as string) || 0;

  const users = userRepository.findAll(limit, offset);
  const total = userRepository.count();

  res.json({
    code: 0,
    message: 'success',
    data: { users, total, limit, offset },
    timestamp: Date.now(),
  });
});

router.get('/users/:id', (req, res) => {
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

  res.json({
    code: 0,
    message: 'success',
    data: { user, roles, permissions },
    timestamp: Date.now(),
  });
});

router.patch('/users/:id', requirePermission('user:write'), (req, res) => {
  const userId = req.params.id;
  const { nickname, avatar, status } = req.body;

  const updates: any = {};
  if (nickname !== undefined) updates.nickname = nickname;
  if (avatar !== undefined) updates.avatar = avatar;
  if (status !== undefined) updates.status = status;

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

  res.json({
    code: 0,
    message: '更新成功',
    data: user,
    timestamp: Date.now(),
  });
});

router.delete('/users/:id', requirePermission('user:delete'), (req, res) => {
  const success = userRepository.delete(req.params.id);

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
});

router.post('/users/:id/roles', (req, res) => {
  const { roleId } = req.body;

  if (!roleId) {
    return res.status(400).json({
      code: 400,
      message: 'roleId 是必填字段',
      timestamp: Date.now(),
    });
  }

  rbacRepository.assignRole(req.params.id, roleId);

  res.json({
    code: 0,
    message: '角色分配成功',
    timestamp: Date.now(),
  });
});

router.delete('/users/:id/roles/:roleId', (req, res) => {
  rbacRepository.removeRole(req.params.id, req.params.roleId);

  res.json({
    code: 0,
    message: '角色移除成功',
    timestamp: Date.now(),
  });
});

router.get('/roles', (req, res) => {
  const roles = rbacRepository.getAllRoles();

  res.json({
    code: 0,
    message: 'success',
    data: roles,
    timestamp: Date.now(),
  });
});

router.get('/permissions', (req, res) => {
  const permissions = rbacRepository.getAllPermissions();

  res.json({
    code: 0,
    message: 'success',
    data: permissions,
    timestamp: Date.now(),
  });
});

router.post('/roles', (req, res) => {
  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({
      code: 400,
      message: 'name 是必填字段',
      timestamp: Date.now(),
    });
  }

  const role = rbacRepository.createRole(name, description);

  res.json({
    code: 0,
    message: '角色创建成功',
    data: role,
    timestamp: Date.now(),
  });
});

router.post('/permissions', (req, res) => {
  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({
      code: 400,
      message: 'name 是必填字段',
      timestamp: Date.now(),
    });
  }

  const permission = rbacRepository.createPermission(name, description);

  res.json({
    code: 0,
    message: '权限创建成功',
    data: permission,
    timestamp: Date.now(),
  });
});

router.post('/roles/:roleId/permissions', (req, res) => {
  const { permissionId } = req.body;

  if (!permissionId) {
    return res.status(400).json({
      code: 400,
      message: 'permissionId 是必填字段',
      timestamp: Date.now(),
    });
  }

  rbacRepository.grantPermission(req.params.roleId, permissionId);

  res.json({
    code: 0,
    message: '权限授予成功',
    timestamp: Date.now(),
  });
});

export default router;
