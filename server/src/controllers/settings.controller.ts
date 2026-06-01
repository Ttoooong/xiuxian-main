import { Request, Response, NextFunction } from 'express';
import { settingsService } from '../services/settings.service';

export class SettingsController {
  // 获取用户设置
  getSettings(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const settings = settingsService.getUserSettings(userId);

      res.json({
        code: 0,
        message: 'success',
        data: settings,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 更新用户设置
  updateSettings(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const settings = settingsService.updateSettings(userId, req.body);

      res.json({
        code: 0,
        message: '设置已更新',
        data: settings,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 重置为默认设置
  resetSettings(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const result = settingsService.resetToDefault(userId);

      res.json({
        code: 0,
        message: result.message,
        data: result.settings,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const settingsController = new SettingsController();
