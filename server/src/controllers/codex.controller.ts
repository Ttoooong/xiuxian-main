import { Request, Response, NextFunction } from 'express';
import {
  getMartialCodex,
  getManualCodex,
  getMartialDetail,
  getPowerBreakdown,
} from '../services/codex.service';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

/**
 * 武学/秘籍图鉴控制器
 *
 * 路由前缀：/api/v1/codex
 * 与 idle.routes（/jianghu）分开的理由：图鉴是「知识库」性质的只读接口，
 * 放在 codex 下比混在江湖状态接口里更清晰。
 */
export class CodexController {
  /**
   * 全部武学图鉴（含玩家状态：是否习得、能否修炼、是否够修为）
   */
  getMartialArts = asyncHandler(async (req: Request, res: Response) => {
    const data = await getMartialCodex(req.userId!);
    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });

  /**
   * 单门武学详情
   */
  getMartialDetail = asyncHandler(async (req: Request, res: Response) => {
    const { skillId } = req.params;
    const data = await getMartialDetail(req.userId!, skillId);
    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });

  /**
   * 全部秘籍图鉴（含玩家状态：是否拥有、来源副本、能否研习）
   */
  getManuals = asyncHandler(async (req: Request, res: Response) => {
    const data = await getManualCodex(req.userId!);
    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });

  /**
   * 战力构成明细
   */
  getPowerBreakdown = asyncHandler(async (req: Request, res: Response) => {
    const data = await getPowerBreakdown(req.userId!);
    res.json({
      code: 0,
      message: 'success',
      data,
      timestamp: Date.now(),
    });
  });
}

export const codexController = new CodexController();
