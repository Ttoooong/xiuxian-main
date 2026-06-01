import { Request, Response, NextFunction } from 'express';
import { orderService } from '../services/order.service';

export class OrderController {
  // 创建VIP订单
  createVipOrder(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { level } = req.body;

      const order = orderService.createVipOrder(userId, level);

      res.status(201).json({
        code: 0,
        message: '订单创建成功',
        data: order,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取订单详情
  getOrder(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { orderId } = req.params;

      const order = orderService.getOrder(orderId, userId);

      res.json({
        code: 0,
        message: 'success',
        data: order,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取用户订单列表
  getUserOrders(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;

      const result = orderService.getUserOrders(userId, limit, offset);

      res.json({
        code: 0,
        message: 'success',
        data: result,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 模拟支付（仅用于测试）
  simulatePayment(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { orderId } = req.params;

      const result = orderService.simulatePayment(orderId, userId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 取消订单
  cancelOrder(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const { orderId } = req.params;

      const result = orderService.cancelOrder(orderId, userId);

      res.json({
        code: 0,
        message: result.message,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }
}

export const orderController = new OrderController();
