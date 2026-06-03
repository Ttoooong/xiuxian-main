import { Request, Response, NextFunction } from 'express';
import { vipService } from '../services/vip.service';

export class VipController {
  // 获取VIP产品列表
  getVipProducts(req: Request, res: Response, next: NextFunction): void {
    try {
      const products = vipService.getVipProducts();

      res.json({
        code: 0,
        message: 'success',
        data: products,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取我的VIP信息
  getMyVip(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const vip = vipService.getUserVip(userId);

      res.json({
        code: 0,
        message: 'success',
        data: vip,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 购买VIP（仅演示，实际需对接支付）
  purchaseVip(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { level } = req.body;

      const vip = vipService.purchaseVip(userId, level);

      res.json({
        code: 0,
        message: 'VIP开通成功',
        data: vip,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 设置自动续费
  setAutoRenew(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const autoRenew = !!req.body.autoRenew;

      const result = vipService.setAutoRenew(userId, autoRenew);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 取消VIP
  cancelVip(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const result = vipService.cancelVip(userId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取VIP权益
  getVipBenefits(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const benefits = vipService.getVipBenefits(userId);

      res.json({
        code: 0,
        message: 'success',
        data: benefits,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const vipController = new VipController();
