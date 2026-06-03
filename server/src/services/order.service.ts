import { orderRepository, Order, CreateOrderData } from '../models/order.repository';
import { vipService } from './vip.service';
import { pillService } from './pill.service';
import { skillService } from './skill.service';
import { pillRepository } from '../models/pill.repository';
import { skillRepository } from '../models/skill.repository';
import { VIP_CONFIG } from '../models/vip.repository';
import { ValidationError, NotFoundError, ForbiddenError, ConflictError } from '../utils/errors';

export interface OrderInfo extends Order {
  product_name?: string;
  product_description?: string;
}

export class OrderService {
  // 创建VIP订单
  createVipOrder(userId: string, level: number): Order {
    const config = VIP_CONFIG[level];
    if (!config || level === 0) {
      throw new ValidationError('无效的VIP等级');
    }

    const order = orderRepository.create(userId, {
      order_type: 'vip',
      product_id: `vip_level_${level}`,
      amount: config.price,
    });

    return order;
  }

  // 创建丹药订单
  createPillOrder(userId: string, pillId: string, quantity: number = 1): Order {
    if (quantity < 1) throw new ValidationError('数量必须大于0');

    const pill = pillService.getPillDetail(pillId);
    if (!pill) {
      throw new NotFoundError('丹药不存在');
    }

    const order = orderRepository.create(userId, {
      order_type: 'pill',
      product_id: pillId,
      amount: pill.price * quantity,
      quantity,
    });

    return order;
  }

  // 获取订单详情
  getOrder(orderId: string, userId: string): OrderInfo {
    const order = orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('订单不存在');
    }

    if (order.user_id !== userId) {
      throw new ForbiddenError('无权查看此订单');
    }

    // 获取产品信息
    const productInfo = this.getProductInfo(order);

    return { ...order, ...productInfo };
  }

  // 获取用户订单列表
  getUserOrders(userId: string, limit: number = 20, offset: number = 0): { orders: OrderInfo[]; total: number } {
    const orders = orderRepository.findByUserId(userId, limit, offset);
    const total = orderRepository.countByUserId(userId);

    const ordersWithInfo = orders.map(order => ({
      ...order,
      ...this.getProductInfo(order),
    }));

    return { orders: ordersWithInfo, total };
  }

  // 模拟支付成功（实际项目中由支付回调处理）
  simulatePayment(orderId: string, userId: string): { success: boolean; message: string } {
    const order = orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('订单不存在');
    }

    if (order.user_id !== userId) {
      throw new ForbiddenError('无权操作此订单');
    }

    if (order.status !== 'pending') {
      throw new ConflictError('订单状态异常');
    }

    const { withTransactionSync } = require('../models/database');

    return withTransactionSync(() => {
      // 模拟支付成功
      orderRepository.markAsPaid(orderId, 'simulate', `sim_${Date.now()}`);

      // 发放商品
      this.deliverProduct(order);

      return { success: true, message: '支付成功' };
    });
  }

  // 取消订单
  cancelOrder(orderId: string, userId: string): { success: boolean; message: string } {
    const order = orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('订单不存在');
    }

    if (order.user_id !== userId) {
      throw new ForbiddenError('无权操作此订单');
    }

    const success = orderRepository.cancel(orderId);
    if (!success) {
      throw new ConflictError('订单无法取消');
    }

    return { success: true, message: '订单已取消' };
  }

  // 发放商品
  private deliverProduct(order: Order): void {
    switch (order.order_type) {
      case 'vip': {
        const level = parseInt(order.product_id.replace('vip_level_', ''));
        const config = VIP_CONFIG[level];
        if (config) {
          vipService.purchaseVip(order.user_id, level);
        }
        break;
      }
      case 'pill': {
        // 将丹药添加到用户库存
        pillRepository.addUserPill(order.user_id, order.product_id, order.quantity || 1);
        break;
      }
      case 'skill': {
        // 授予用户功法
        if (!skillRepository.hasSkill(order.user_id, order.product_id)) {
          skillRepository.learnSkill(order.user_id, order.product_id);
        }
        break;
      }
    }
  }

  // 获取产品信息
  private getProductInfo(order: Order): { product_name?: string; product_description?: string } {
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
          const pill = pillService.getPillDetail(order.product_id);
          return { product_name: pill.name, product_description: pill.description || '' };
        } catch {
          break;
        }
      }
      case 'skill': {
        try {
          const skill = skillRepository.findById(order.product_id);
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
