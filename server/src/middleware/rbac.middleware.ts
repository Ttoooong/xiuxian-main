import { Request, Response, NextFunction } from 'express';
import { rbacRepository } from '../models/rbac.repository';

export function requirePermission(permission: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.userId) {
      res.status(401).json({
        code: 401,
        message: '请先登录',
        timestamp: Date.now(),
      });
      return;
    }

    const hasPermission = await rbacRepository.hasPermission(req.userId, permission);

    if (!hasPermission) {
      res.status(403).json({
        code: 403,
        message: '没有访问权限',
        data: { requiredPermission: permission },
        timestamp: Date.now(),
      });
      return;
    }

    next();
  };
}

export function requireRole(roleName: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.userId) {
      res.status(401).json({
        code: 401,
        message: '请先登录',
        timestamp: Date.now(),
      });
      return;
    }

    const hasRole = await rbacRepository.hasRole(req.userId, roleName);

    if (!hasRole) {
      res.status(403).json({
        code: 403,
        message: '没有访问权限',
        data: { requiredRole: roleName },
        timestamp: Date.now(),
      });
      return;
    }

    next();
  };
}

export async function requireVip(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.userId) {
    res.status(401).json({
      code: 401,
      message: '请先登录',
      timestamp: Date.now(),
    });
    return;
  }

  const { vipRepository } = require('../models/vip.repository');
  const hasVip = await vipRepository.isVipValid(req.userId);

  if (!hasVip) {
    res.status(403).json({
      code: 403,
      message: '此内容需要 VIP 会员才能访问',
      data: { requiresVip: true },
      timestamp: Date.now(),
    });
    return;
  }

  next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.userId) {
    res.status(401).json({
      code: 401,
      message: '请先登录',
      timestamp: Date.now(),
    });
    return;
  }

  const hasAdmin = await rbacRepository.hasRole(req.userId, 'admin');

  if (!hasAdmin) {
    res.status(403).json({
      code: 403,
      message: '需要管理员权限',
      data: { requiresAdmin: true },
      timestamp: Date.now(),
    });
    return;
  }

  next();
}
