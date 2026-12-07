import { Request, Response, NextFunction } from 'express';
import { wuxingRealmService } from '../services/wuxing-realm.service';
import { idleRepository } from '../models/idle.repository';
import { powerService } from '../services/power.service';
import { realmTier, REALM_STAGES, MAX_REALM_LEVEL } from '../content/realms';

/**
 * 武侠境界控制器（Phase 3.1）
 */

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class WuxingRealmController {
  /** 获取当前境界信息 */
  getRealm = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const info = await wuxingRealmService.getRealmInfo(userId);
    res.json({
      code: 0,
      message: 'success',
      data: info,
      timestamp: Date.now(),
    });
  });

  /** 突破 */
  breakthrough = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const bonus = Number(req.body?.bonus ?? 0);
    const result = await wuxingRealmService.breakthrough(userId, bonus);

    // 突破成功后重算战力（属性随境界变化）
    if (result.success) {
      await powerService.recalcAndSave(userId);
    }

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  /** 全部境界配置（境界图） */
  getTiers = asyncHandler(async (_req: Request, res: Response) => {
    res.json({
      code: 0,
      message: 'success',
      data: {
        maxLevel: MAX_REALM_LEVEL,
        stages: REALM_STAGES,
        tiers: wuxingRealmService.getAllTiers(),
      },
      timestamp: Date.now(),
    });
  });

  /** 突破历史 */
  getHistory = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const limit = Math.min(50, Number(req.query.limit ?? 20));
    const history = await wuxingRealmService.getHistory(userId, limit);
    res.json({
      code: 0,
      message: 'success',
      data: history,
      timestamp: Date.now(),
    });
  });

  /** 境界阶的门槛说明（供其他系统引用） */
  getTierInfo = asyncHandler(async (req: Request, res: Response) => {
    const level = Number(req.params.level ?? 0);
    const tier = realmTier(level);
    res.json({
      code: 0,
      message: 'success',
      data: tier,
      timestamp: Date.now(),
    });
  });

  /** 结算放置收益并返回境界状态 */
  settle = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { settleIdle } = await import('../services/idle.service');
    const settleResult = await settleIdle(userId);
    const info = await wuxingRealmService.getRealmInfo(userId);
    res.json({
      code: 0,
      message: 'success',
      data: { settle: settleResult, realm: info },
      timestamp: Date.now(),
    });
  });
}

export const wuxingRealmController = new WuxingRealmController();
