import { Request, Response, NextFunction } from 'express';
import { vipService } from '../services/vip.service';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class VipController {
  // 获取VIP产品列表
  getVipProducts = asyncHandler(async (req: Request, res: Response) => {
    const products = vipService.getVipProducts();

    res.json({
      code: 0,
      message: 'success',
      data: products,
      timestamp: Date.now(),
    });
  });

  // 获取我的VIP信息
  getMyVip = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const vip = await vipService.getUserVip(userId);

    res.json({
      code: 0,
      message: 'success',
      data: vip,
      timestamp: Date.now(),
    });
  });

  // 购买VIP（仅演示，实际需对接支付）
  purchaseVip = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { level } = req.body;

    const vip = await vipService.purchaseVip(userId, level);

    res.json({
      code: 0,
      message: 'VIP开通成功',
      data: vip,
      timestamp: Date.now(),
    });
  });

  // 设置自动续费
  setAutoRenew = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const autoRenew = !!req.body.autoRenew;

    const result = await vipService.setAutoRenew(userId, autoRenew);

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 取消VIP
  cancelVip = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const result = await vipService.cancelVip(userId);

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 获取VIP权益
  getVipBenefits = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const benefits = await vipService.getVipBenefits(userId);

    res.json({
      code: 0,
      message: 'success',
      data: benefits,
      timestamp: Date.now(),
    });
  });
}

export const vipController = new VipController();