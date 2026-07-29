import { orderRepository, Order } from '../models/order.repository';
import { vipService } from './vip.service';
import { pillService } from './pill.service';
import { pillRepository } from '../models/pill.repository';
import { skillRepository } from '../models/skill.repository';
import { VIP_CONFIG } from '../models/vip.repository';
import { withTransaction } from '../models/database';
import db from '../models/database';
import { ValidationError, NotFoundError, ForbiddenError, ConflictError } from '../utils/errors';
import { getPaymentProvider } from './payment';
import { PaymentOrder } from './payment/types';
import { riskControlService } from './risk_control.service';

export interface OrderInfo extends Order {
  product_name?: string;
  product_description?: string;
}

/** 支付回调结果（用于跨方法传递） */
export interface PaymentCallbackResult {
  transactionId: string;
  paidAmount: number;
  paidAt: string;
  paymentMethod: string;
}

export class OrderService {
  // 创建VIP订单
  async createVipOrder(userId: string, level: number): Promise<{ order: Order; prepay: any }> {
    // 风控检查
    const riskCheck = await riskControlService.check(userId, 'payment_failure');
    if (!riskCheck.allowed) {
      throw new ForbiddenError(riskCheck.reason || '操作已被限制');
    }

    const config = VIP_CONFIG[level];
    if (!config || level === 0) {
      throw new ValidationError('无效的VIP等级');
    }

    const order = await orderRepository.create(userId, {
      order_type: 'vip',
      product_id: `vip_level_${level}`,
      amount: config.price,
    });

    // 调用支付提供商获取 prepay 参数
    const provider = getPaymentProvider();
    const prepay = await provider.createOrder({
      orderId: order.id,
      amount: order.amount,
      subject: config.name,
      description: `${config.duration_days}天会员`,
      userId,
    });

    if (!prepay.success) {
      throw new ValidationError(prepay.error || '支付初始化失败');
    }

    return { order, prepay };
  }

  // 创建丹药订单
  async createPillOrder(userId: string, pillId: string, quantity: number = 1): Promise<{ order: Order; prepay: any }> {
    if (quantity < 1) throw new ValidationError('数量必须大于0');

    const pill = await pillService.getPillDetail(pillId);
    if (!pill) {
      throw new NotFoundError('丹药不存在');
    }

    const order = await orderRepository.create(userId, {
      order_type: 'pill',
      product_id: pillId,
      amount: pill.price * quantity,
      quantity,
    });

    const provider = getPaymentProvider();
    const prepay = await provider.createOrder({
      orderId: order.id,
      amount: order.amount,
      subject: pill.name,
      description: `炼丹 x${quantity}`,
      userId,
    });

    if (!prepay.success) {
      throw new ValidationError(prepay.error || '支付初始化失败');
    }

    return { order, prepay };
  }

  // 获取订单详情
  async getOrder(orderId: string, userId: string): Promise<OrderInfo> {
    const order = await orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('订单不存在');
    }

    if (order.user_id !== userId) {
      throw new ForbiddenError('无权查看此订单');
    }

    const productInfo = await this.getProductInfo(order);

    return { ...order, ...productInfo };
  }

  // 获取用户订单列表
  async getUserOrders(userId: string, limit: number = 20, offset: number = 0): Promise<{ orders: OrderInfo[]; total: number }> {
    const orders = await orderRepository.findByUserId(userId, limit, offset);
    const total = await orderRepository.countByUserId(userId);

    const ordersWithInfo = await Promise.all(
      orders.map(async order => ({
        ...order,
        ...(await this.getProductInfo(order)),
      }))
    );

    return { orders: ordersWithInfo, total };
  }

  // 模拟支付成功（仅Mock模式下使用，由 payment.routes 回调处理）
  async simulatePayment(orderId: string, userId: string): Promise<{ success: boolean; message: string }> {
    const order = await orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('订单不存在');
    }

    if (order.user_id !== userId) {
      throw new ForbiddenError('无权操作此订单');
    }

    if (order.status !== 'pending') {
      throw new ConflictError('订单状态异常');
    }

    return await withTransaction(async (tx) => {
      await tx.run(
        `UPDATE orders
         SET status = 'paid', payment_method = ?, transaction_id = ?, paid_at = ?
         WHERE id = ?`,
        ['simulate', `sim_${Date.now()}`, new Date().toISOString(), orderId]
      );

      await this.deliverProduct(order);

      return { success: true, message: '支付成功' };
    });
  }

  // 处理支付回调（由 payment.routes 调用的统一入口）
  async handlePaymentCallback(
    orderId: string,
    result: PaymentCallbackResult,
  ): Promise<Order> {
    const order = await orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('订单不存在');
    }

    if (order.status !== 'pending') {
      // 幂等处理：已支付则直接返回
      if (order.status === 'paid' && order.transaction_id === result.transactionId) {
        return order;
      }
      throw new ConflictError('订单状态异常');
    }

    return await withTransaction(async (tx) => {
      await tx.run(
        `UPDATE orders
         SET status = 'paid', payment_method = ?, transaction_id = ?, paid_at = ?
         WHERE id = ? AND status = 'pending'`,
        [result.paymentMethod, result.transactionId, result.paidAt, orderId]
      );

      // 发放商品
      const updatedOrder = await orderRepository.findById(orderId);
      if (updatedOrder) {
        await this.deliverProduct(updatedOrder);
      }

      return updatedOrder!;
    });
  }

  // 取消订单
  async cancelOrder(orderId: string, userId: string): Promise<{ success: boolean; message: string }> {
    const order = await orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('订单不存在');
    }

    if (order.user_id !== userId) {
      throw new ForbiddenError('无权操作此订单');
    }

    const success = await orderRepository.cancel(orderId);
    if (!success) {
      throw new ConflictError('订单无法取消');
    }

    return { success: true, message: '订单已取消' };
  }

  // 退款
  async refundOrder(orderId: string, userId: string, reason?: string): Promise<{ success: boolean; message: string }> {
    const order = await orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('订单不存在');
    }

    if (order.user_id !== userId) {
      throw new ForbiddenError('无权操作此订单');
    }

    if (order.status !== 'paid') {
      throw new ConflictError('订单未支付或已退款');
    }

    const provider = getPaymentProvider();
    const refund = await provider.refund({
      orderId,
      refundAmount: order.amount,
      reason,
    });

    if (!refund.success) {
      await riskControlService.recordEvent(userId, 'payment_failure');
      throw new ValidationError(refund.error || '退款失败');
    }

    await orderRepository.refund(orderId);

    return { success: true, message: '退款成功' };
  }

  // 获取订单状态（支持回调失败时主动查询）
  async getOrderStatus(orderId: string, userId: string): Promise<{ status: string; transactionId?: string }> {
    const order = await orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('订单不存在');
    }

    if (order.user_id !== userId) {
      throw new ForbiddenError('无权查看此订单');
    }

    if (order.status === 'pending') {
      const provider = getPaymentProvider();
      const result = await provider.queryOrder(orderId);
      if (result.status === 'paid' && result.transactionId && order.status === 'pending') {
        // 主动查询发现已支付，触发回调处理
        await this.handlePaymentCallback(orderId, {
          transactionId: result.transactionId,
          paidAmount: result.paidAmount || order.amount,
          paidAt: result.paidAt || new Date().toISOString(),
          paymentMethod: result.transactionId.startsWith('wx_') ? 'wechat' : 'alipay',
        });
        const updated = await orderRepository.findById(orderId);
        return { status: updated?.status || 'paid' };
      }
    }

    return { status: order.status, transactionId: order.transaction_id || undefined };
  }

  // 自动取消超时订单（由 cron 调用）
  async cancelExpiredOrders(): Promise<number> {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const result = await db.run(
      `UPDATE orders SET status = 'cancelled'
       WHERE status = 'pending' AND created_at < ?`,
      [thirtyMinutesAgo]
    );
    return result.changes;
  }

  // 发放商品
  private async deliverProduct(order: Order): Promise<void> {
    switch (order.order_type) {
      case 'vip': {
        const level = parseInt(order.product_id.replace('vip_level_', ''));
        const config = VIP_CONFIG[level];
        if (config) {
          await vipService.purchaseVip(order.user_id, level);
        }
        break;
      }
      case 'pill': {
        await pillRepository.addUserPill(order.user_id, order.product_id, order.quantity || 1);
        break;
      }
      case 'skill': {
        const owns = await skillRepository.hasSkill(order.user_id, order.product_id);
        if (!owns) {
          await skillRepository.learnSkill(order.user_id, order.product_id);
        }
        break;
      }
    }
  }

  // 获取产品信息
  private async getProductInfo(order: Order): Promise<{ product_name?: string; product_description?: string }> {
    switch (order.order_type) {
      case 'vip': {
        const level = parseInt(order.product_id.replace('vip_level_', ''));
        const config = VIP_CONFIG[level];
        if (config) {
          return {
            product_name: config.name,
            product_description: `${config.duration_days}天会员`,
          };
        }
        break;
      }
      case 'pill': {
        try {
          const pill = await pillService.getPillDetail(order.product_id);
          return { product_name: pill.name, product_description: pill.description || '' };
        } catch {
          break;
        }
      }
      case 'skill': {
        try {
          const skill = await skillRepository.findById(order.product_id);
          if (skill) {
            return { product_name: skill.name, product_description: skill.description || '' };
          }
        } catch {
          break;
        }
      }
    }
    return {};
  }
}

export const orderService = new OrderService();