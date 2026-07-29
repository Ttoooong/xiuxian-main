import db from './database';
import { v4 as uuidv4 } from 'uuid';

export interface Order {
  id: string;
  user_id: string;
  order_type: string; // vip, pill, skill, etc
  product_id: string;
  amount: number;
  quantity: number;
  currency: string;
  status: string; // pending, paid, cancelled, refunded
  payment_method: string | null;
  transaction_id: string | null;
  created_at: string;
  paid_at: string | null;
}

export interface CreateOrderData {
  order_type: string;
  product_id: string;
  amount: number;
  quantity?: number;
  currency?: string;
}

export class OrderRepository {
  // 创建订单
  async create(userId: string, data: CreateOrderData): Promise<Order> {
    const id = uuidv4();
    const now = new Date().toISOString();
    const quantity = data.quantity || 1;

    await db.run(
      `INSERT INTO orders (id, user_id, order_type, product_id, amount, quantity, currency, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [id, userId, data.order_type, data.product_id, data.amount, quantity, data.currency || 'CNY', now]
    );

    return (await this.findById(id))!;
  }

  // 根据ID查找订单
  async findById(id: string): Promise<Order | null> {
    return (await db.get('SELECT * FROM orders WHERE id = ?', [id])) as Order | null;
  }

  // 根据用户ID查找订单
  async findByUserId(userId: string, limit: number = 20, offset: number = 0): Promise<Order[]> {
    return (await db.all(
      `SELECT * FROM orders
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [userId, limit, offset]
    )) as Order[];
  }

  // 更新订单状态
  async updateStatus(id: string, status: string): Promise<boolean> {
    const result = await db.run('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    return result.changes > 0;
  }

  // 支付成功
  async markAsPaid(id: string, paymentMethod: string, transactionId: string): Promise<boolean> {
    const now = new Date().toISOString();
    const result = await db.run(
      `UPDATE orders
       SET status = 'paid', payment_method = ?, transaction_id = ?, paid_at = ?
       WHERE id = ?`,
      [paymentMethod, transactionId, now, id]
    );
    return result.changes > 0;
  }

  // 取消订单
  async cancel(id: string): Promise<boolean> {
    const result = await db.run(
      "UPDATE orders SET status = 'cancelled' WHERE id = ? AND status = 'pending'",
      [id]
    );
    return result.changes > 0;
  }

  // 退款
  async refund(id: string): Promise<boolean> {
    const result = await db.run(
      "UPDATE orders SET status = 'refunded' WHERE id = ? AND status = 'paid'",
      [id]
    );
    return result.changes > 0;
  }

  // 获取用户待支付订单
  async getPendingOrders(userId: string): Promise<Order[]> {
    return (await db.all(
      `SELECT * FROM orders
       WHERE user_id = ? AND status = 'pending'
       ORDER BY created_at DESC`,
      [userId]
    )) as Order[];
  }

  // 统计用户订单
  async countByUserId(userId: string): Promise<number> {
    const row = (await db.get('SELECT COUNT(*) as count FROM orders WHERE user_id = ?', [userId])) as { count: string } | undefined;
    return parseInt(row?.count ?? '0');
  }
}

export const orderRepository = new OrderRepository();