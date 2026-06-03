import { Request, Response, NextFunction } from 'express';
import { realmService } from '../services/realm.service';
import { taskService } from '../services/task.service';
import { notificationRepository } from '../models/notification.repository';

export class RealmController {
  // 获取突破状态
  getBreakthroughStatus(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const status = realmService.getBreakthroughStatus(userId);

      // 转换为 snake_case 以匹配前端期望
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
    } catch (error) {
      next(error);
    }
  }

  // 开始突破
  startBreakthrough(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const result = realmService.startBreakthrough(userId);
      
      res.json({
        code: result.success ? 0 : 400,
        message: result.message,
        data: result.success ? result.task : null,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 完成突破
  completeBreakthrough(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const taskId = Array.isArray(req.params.taskId) ? req.params.taskId[0] : req.params.taskId;
      const result = realmService.completeBreakthrough(userId, taskId);

      if (result.success) {
        taskService.onBreakthrough(userId);
        notificationRepository.create(userId, 'breakthrough', '境界突破成功！', `恭喜晋升为${result.newRealm.name}！`);
      }

      res.json({
        code: result.success ? 0 : 400,
        message: result.message,
        data: result.success ? result.newRealm : null,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取所有境界配置
  getAllRealms(req: Request, res: Response, next: NextFunction): void {
    try {
      const realms = realmService.getAllRealms();

      // 转换为 snake_case 以匹配前端期望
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
    } catch (error) {
      next(error);
    }
  }

  // 获取用户境界信息
  getUserRealm(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const cultivation = realmService.getUserRealm(userId);

      // 计算境界倍率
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
    } catch (error) {
      next(error);
    }
  }
}

export const realmController = new RealmController();
