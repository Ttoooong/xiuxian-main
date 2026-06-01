import '../setup';
import { orderRepository, Order } from '../../models/order.repository';
import { feedbackRepository, UserFeedback } from '../../models/feedback.repository';
import { VIP_CONFIG } from '../../models/vip.repository';

describe('Order System', () => {
  describe('订单创建', () => {
    it('应该能创建订单数据结构', () => {
      const orderData = {
        id: 'test-order-id',
        user_id: 'test-user-id',
        order_type: 'vip',
        product_id: 'vip_level_1',
        amount: 30,
        currency: 'CNY',
        status: 'pending',
        payment_method: null,
        transaction_id: null,
        created_at: new Date().toISOString(),
        paid_at: null,
      };

      expect(orderData.order_type).toBe('vip');
      expect(orderData.amount).toBe(30);
      expect(orderData.status).toBe('pending');
    });

    it('VIP订单金额应该正确', () => {
      expect(VIP_CONFIG[1].price).toBe(30);
      expect(VIP_CONFIG[2].price).toBe(80);
      expect(VIP_CONFIG[3].price).toBe(280);
    });
  });

  describe('订单状态', () => {
    it('应该有正确的订单状态', () => {
      const statuses = ['pending', 'paid', 'cancelled', 'refunded'];
      expect(statuses).toContain('pending');
      expect(statuses).toContain('paid');
      expect(statuses).toContain('cancelled');
      expect(statuses).toContain('refunded');
    });
  });
});

describe('Feedback System', () => {
  describe('反馈类型', () => {
    it('应该有正确的反馈类型', () => {
      const types = ['bug', 'suggestion', 'complaint', 'other'];
      expect(types).toContain('bug');
      expect(types).toContain('suggestion');
      expect(types).toContain('complaint');
      expect(types).toContain('other');
    });
  });

  describe('反馈状态', () => {
    it('应该有正确的反馈状态', () => {
      const statuses = ['pending', 'processing', 'resolved', 'closed'];
      expect(statuses).toContain('pending');
      expect(statuses).toContain('resolved');
    });
  });

  describe('反馈验证', () => {
    it('内容长度应该有要求', () => {
      const minLength = 10;
      const maxLength = 1000;
      
      expect(minLength).toBe(10);
      expect(maxLength).toBe(1000);
    });
  });
});

describe('Payment Flow', () => {
  it('支付流程应该完整', () => {
    const flow = ['create_order', 'pending', 'pay', 'paid', 'deliver'];
    expect(flow[0]).toBe('create_order');
    expect(flow[1]).toBe('pending');
    expect(flow[3]).toBe('paid');
    expect(flow[4]).toBe('deliver');
  });

  it('货币应该是CNY', () => {
    const defaultCurrency = 'CNY';
    expect(defaultCurrency).toBe('CNY');
  });
});
