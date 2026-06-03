import { Request, Response, NextFunction } from 'express';
import { pillService } from '../services/pill.service';

export class PillController {
  // 获取丹药商店
  getPillShop(req: Request, res: Response, next: NextFunction): void {
    try {
      const pills = pillService.getPillShop();

      res.json({
        code: 0,
        message: 'success',
        data: pills,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取丹药详情
  getPillDetail(req: Request, res: Response, next: NextFunction): void {
    try {
      const { pillId } = req.params;
      const pill = pillService.getPillDetail(pillId);

      res.json({
        code: 0,
        message: 'success',
        data: pill,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取我的丹药
  getMyPills(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const pills = pillService.getUserPills(userId);

      res.json({
        code: 0,
        message: 'success',
        data: pills,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 购买丹药
  buyPill(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { pillId } = req.params;
      const { quantity = 1 } = req.body;

      const result = pillService.buyPill(userId, pillId, quantity);

      res.json({
        code: 0,
        message: result.message,
        data: {
          id: `${userId}_${result.pill.id}`,
          pill_id: result.pill.id,
          pill_name: result.pill.name,
          effect_type: result.pill.effect_type,
          effect_value: result.pill.effect_value,
          quantity: result.quantity,
          is_active: false,
          purchased_at: new Date().toISOString(),
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 使用丹药
  usePill(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { pillId } = req.params;

      const result = pillService.usePill(userId, pillId);

      res.json({
        code: 0,
        message: result.message,
        data: {
          effect: result.effect,
          pill: result.pill,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取当前生效的丹药效果
  getActiveEffects(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const effects = pillService.getActiveEffects(userId);

      res.json({
        code: 0,
        message: 'success',
        data: effects,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const pillController = new PillController();
