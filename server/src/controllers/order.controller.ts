import { Request, Response, NextFunction } from 'express';
import { orderService } from '../services/order.service';
import { config } from '../config';

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class OrderController {
  // 创建VIP订单
  createVipOrder = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { level } = req.body;

    if (!level || ![1, 2, 3].includes(level)) {
      res.status(400).json({ code: 400, message: 'VIP等级无效，可选值：1、2、3', timestamp: Date.now() });
      return;
    }

    const { order, prepay } = await orderService.createVipOrder(userId, level);

    res.status(201).json({
      code: 0,
      message: '订单创建成功',
      data: { order, prepay },
      timestamp: Date.now(),
    });
  });

  // 获取订单详情
  getOrder = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { orderId } = req.params;

    const order = await orderService.getOrder(orderId, userId);

    res.json({
      code: 0,
      message: 'success',
      data: order,
      timestamp: Date.now(),
    });
  });

  // 获取用户订单列表
  getUserOrders = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);

    const result = await orderService.getUserOrders(userId, limit, offset);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 模拟支付（仅开发/Mock 模式下使用；生产环境任何路径都不应能伪造 paid）
  simulatePayment = asyncHandler(async (req: Request, res: Response) => {
    // 🔒 生产环境守卫（T1.5）：即使路由层未生效，控制器层也直接返回 404，
    // 防止任何已登录用户把自己的 pending 订单标为 paid。
    if (config.nodeEnv === 'production') {
      res.status(404).json({
        code: 404,
        message: 'Not found',
        timestamp: Date.now(),
      });
      return;
    }

    const userId = req.userId!;
    const { orderId } = req.params;

    const result = await orderService.simulatePayment(orderId, userId);

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 取消订单
  cancelOrder = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { orderId } = req.params;

    const result = await orderService.cancelOrder(orderId, userId);

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });

  // 获取订单状态（主动查询）
  getOrderStatus = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { orderId } = req.params;

    const result = await orderService.getOrderStatus(orderId, userId);

    res.json({
      code: 0,
      message: 'success',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 退款
  refundOrder = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { orderId } = req.params;
    const { reason } = req.body;

    const result = await orderService.refundOrder(orderId, userId, reason);

    res.json({
      code: 0,
      message: result.message,
      timestamp: Date.now(),
    });
  });
}

export const orderController = new OrderController();