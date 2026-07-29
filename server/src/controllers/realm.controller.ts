import { Request, Response, NextFunction } from 'express';
import { realmService } from '../services/realm.service';
import { taskService } from '../services/task.service';
import { notificationRepository } from '../models/notification.repository';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class RealmController {
  // 获取突破状态
  getBreakthroughStatus = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const status = await realmService.getBreakthroughStatus(userId);

    const data = {
      can_breakthrough: status.canBreakthrough,
      reason: status.reason,
      current_realm: {
        level: status.currentRealm.level,
        name: status.currentRealm.name,
      },
      target_realm: {
        level: status.targetRealm.level,
        name: status.targetRealm.name,
        qi_required: status.targetRealm.qiRequired,
      },
      task: status.task ? {
        id: status.task.id,
        status: status.task.status,
        progress: status.task.progress,
        expires_at: status.task.expiresAt,
      } : undefined,
    };

    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });

  // 开始突破
  startBreakthrough = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const result = await realmService.startBreakthrough(userId);

    res.json({
      code: result.success ? 0 : 400,
      message: result.message,
      data: result.success ? result.task : null,
      timestamp: Date.now(),
    });
  });

  // 完成突破
  completeBreakthrough = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const taskId = Array.isArray(req.params.taskId) ? req.params.taskId[0] : req.params.taskId;
    const result = await realmService.completeBreakthrough(userId, taskId);

    if (result.success) {
      await taskService.onBreakthrough(userId);
      await notificationRepository.create(userId, 'breakthrough', '境界突破成功！', `恭喜晋升为${result.newRealm.name}！`);
    }

    res.json({
      code: result.success ? 0 : 400,
      message: result.message,
      data: result.success ? result.newRealm : null,
      timestamp: Date.now(),
    });
  });

  // 获取所有境界配置
  getAllRealms = asyncHandler(async (req: Request, res: Response) => {
    const realms = realmService.getAllRealms();

    const data = realms.map(r => ({
      level: r.level,
      name: r.name,
      qi_required: r.qiRequired,
      task: r.task,
    }));

    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });

  // 获取用户境界信息
  getUserRealm = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const cultivation = await realmService.getUserRealm(userId);

    const multiplier = 1.0 + (cultivation?.realm_level ?? 0) * 0.05;

    res.json({
      code: 0,
      message: 'success',
      data: {
        ...cultivation,
        multiplier,
      },
      timestamp: Date.now(),
    });
  });
}

export const realmController = new RealmController();