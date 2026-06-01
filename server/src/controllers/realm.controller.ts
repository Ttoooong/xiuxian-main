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
      
      res.json({
        code: 0,
        message: 'success',
        data: status,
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
      
      res.json({
        code: 0,
        message: 'success',
        data: realms,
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
      
      res.json({
        code: 0,
        message: 'success',
        data: cultivation,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const realmController = new RealmController();
