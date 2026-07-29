import { Request, Response, NextFunction } from 'express';
import { settingsService } from '../services/settings.service';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class SettingsController {
  // 获取用户设置
  getSettings = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const settings = await settingsService.getUserSettings(userId);

    res.json({
      code: 0,
      message: 'success',
      data: settings,
      timestamp: Date.now(),
    });
  });

  // 更新用户设置
  updateSettings = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const settings = await settingsService.updateSettings(userId, req.body);

    res.json({
      code: 0,
      message: '设置已更新',
      data: settings,
      timestamp: Date.now(),
    });
  });

  // 重置为默认设置
  resetSettings = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const result = await settingsService.resetToDefault(userId);

    res.json({
      code: 0,
      message: result.message,
      data: result.settings,
      timestamp: Date.now(),
    });
  });
}

export const settingsController = new SettingsController();