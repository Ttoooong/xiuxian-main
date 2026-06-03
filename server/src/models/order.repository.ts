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
  create(userId: string, data: CreateOrderData): Order {
    const id = uuidv4();
    const now = new Date().toISOString();
    const quantity = data.quantity || 1;

    const stmt = db.prepare(`
      INSERT INTO orders (id, user_id, order_type, product_id, amount, quantity, currency, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
    `);
    stmt.run(id, userId, data.order_type, data.product_id, data.amount, quantity, data.currency || 'CNY', now);

    return this.findById(id)!;
  }

  // 根据ID查找订单
  findById(id: string): Order | null {
    const stmt = db.prepare('SELECT * FROM orders WHERE id = ?');
    return stmt.get(id) as Order | null;
  }

  // 根据用户ID查找订单
  findByUserId(userId: string, limit: number = 20, offset: number = 0): Order[] {
    const stmt = db.prepare(`
      SELECT * FROM orders 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `);
    return stmt.all(userId, limit, offset) as Order[];
  }

  // 更新订单状态
  updateStatus(id: string, status: string): boolean {
    const stmt = db.prepare('UPDATE orders SET status = ? WHERE id = ?');
    const result = stmt.run(status, id);
    return result.changes > 0;
  }

  // 支付成功
  markAsPaid(id: string, paymentMethod: string, transactionId: string): boolean {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE orders 
      SET status = 'paid', payment_method = ?, transaction_id = ?, paid_at = ? 
      WHERE id = ?
    `);
    const result = stmt.run(paymentMethod, transactionId, now, id);
    return result.changes > 0;
  }

  // 取消订单
  cancel(id: string): boolean {
    const stmt = db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ? AND status = 'pending'");
    const result = stmt.run(id);
    return result.changes > 0;
  }

  // 退款
  refund(id: string): boolean {
    const stmt = db.prepare("UPDATE orders SET status = 'refunded' WHERE id = ? AND status = 'paid'");
    const result = stmt.run(id);
    return result.changes > 0;
  }

  // 获取用户待支付订单
  getPendingOrders(userId: string): Order[] {
    const stmt = db.prepare(`
      SELECT * FROM orders 
      WHERE user_id = ? AND status = 'pending' 
      ORDER BY created_at DESC
    `);
    return stmt.all(userId) as Order[];
  }

  // 统计用户订单
  countByUserId(userId: string): number {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM orders WHERE user_id = ?');
    return (stmt.get(userId) as { count: number }).count;
  }
}

export const orderRepository = new OrderRepository();
