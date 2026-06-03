import { Request, Response, NextFunction } from 'express';
import { taskService } from '../services/task.service';

export class TaskController {
  getDailyTasks(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const tasks = taskService.getDailyTasks(userId);
      res.json({ code: 0, message: 'success', data: tasks, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  getWeeklyTasks(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const tasks = taskService.getWeeklyTasks(userId);
      res.json({ code: 0, message: 'success', data: tasks, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  getMonthlyTasks(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const tasks = taskService.getMonthlyTasks(userId);
      res.json({ code: 0, message: 'success', data: tasks, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  claimTaskReward(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const taskId = req.params.taskId;
      const result = taskService.claimTaskReward(userId, taskId);
      res.json({ code: 0, message: '领取成功', data: result, timestamp: Date.now() });
    } catch (error) {
      if (error instanceof Error && error.message === '任务未完成或已领取') {
        res.status(400).json({ code: 400, message: error.message, timestamp: Date.now() });
        return;
      }
      next(error);
    }
  }

  getAllAchievements(req: Request, res: Response, next: NextFunction): void {
    try {
      const { achievementRepository } = require('../models/task.repository');
      const achievements = achievementRepository.findAll();
      res.json({ code: 0, message: 'success', data: achievements, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  getUserAchievements(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { achievementRepository } = require('../models/task.repository');
      achievementRepository.initUserAchievements(userId);
      const achievements = achievementRepository.getUserAchievements(userId);
      res.json({ code: 0, message: 'success', data: achievements, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  claimAchievementReward(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const achievementId = req.params.achievementId;
      const result = taskService.claimAchievementReward(userId, achievementId);
      res.json({ code: 0, message: '领取成功', data: result, timestamp: Date.now() });
    } catch (error) {
      if (error instanceof Error && (error.message === '成就未解锁或不存在' || error.message === '奖励已领取')) {
        res.status(400).json({ code: 400, message: error.message, timestamp: Date.now() });
        return;
      }
      next(error);
    }
  }

  syncProgress(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const currency = taskService.syncProgress(userId, req.body);
      res.json({ code: 0, message: 'success', data: { currency }, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }
}

export const taskController = new TaskController();
