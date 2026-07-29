import { Request, Response, NextFunction } from 'express';
import { pillService } from '../services/pill.service';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class PillController {
  // 获取丹药商店
  getPillShop = asyncHandler(async (req: Request, res: Response) => {
    const pills = await pillService.getPillShop();

    res.json({
      code: 0,
      message: 'success',
      data: pills,
      timestamp: Date.now(),
    });
  });

  // 获取丹药详情
  getPillDetail = asyncHandler(async (req: Request, res: Response) => {
    const { pillId } = req.params;
    const pill = await pillService.getPillDetail(pillId);

    res.json({
      code: 0,
      message: 'success',
      data: pill,
      timestamp: Date.now(),
    });
  });

  // 获取我的丹药
  getMyPills = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const pills = await pillService.getUserPills(userId);

    res.json({
      code: 0,
      message: 'success',
      data: pills,
      timestamp: Date.now(),
    });
  });

  // 购买丹药
  buyPill = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { pillId } = req.params;
    const { quantity = 1 } = req.body;

    const result = await pillService.buyPill(userId, pillId, quantity);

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
  });

  // 使用丹药
  usePill = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { pillId } = req.params;

    const result = await pillService.usePill(userId, pillId);

    res.json({
      code: 0,
      message: result.message,
      data: {
        effect: result.effect,
        pill: result.pill,
      },
      timestamp: Date.now(),
    });
  });

  // 获取当前生效的丹药效果
  getActiveEffects = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const effects = await pillService.getActiveEffects(userId);

    res.json({
      code: 0,
      message: 'success',
      data: effects,
      timestamp: Date.now(),
    });
  });
}

export const pillController = new PillController();