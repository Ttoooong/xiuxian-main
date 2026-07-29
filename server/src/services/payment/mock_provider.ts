import { PaymentProvider, PaymentOrder, PrepayResponse, PaymentQuery, RefundRequest, RefundResponse, CallbackResult, PaymentStatus } from './types';

/**
 * Mock 支付提供商 — 开发/沙箱模式使用
 * 模拟支付成功，不调用真实网关。
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock';

  async createOrder(order: PaymentOrder): Promise<PrepayResponse> {
    const prepayId = `mock_prepay_${order.orderId}_${Date.now()}`;
    return {
      success: true,
      prepayId,
      payParams: {
        orderId: order.orderId,
        amount: String(order.amount),
        mockPayUrl: `/api/v1/dev/payment/mock-pay/${order.orderId}`,
      },
    };
  }

  async queryOrder(orderId: string): Promise<PaymentQuery> {
    return { success: true, status: 'paid', transactionId: `mock_txn_${orderId}` };
  }

  async parseCallback(providerData: unknown): Promise<CallbackResult> {
    const data = providerData as Record<string, string>;
    return {
      transactionId: data.transaction_id || `mock_txn_${Date.now()}`,
      orderId: data.order_id || '',
      paidAmount: parseInt(data.amount || '0'),
      paidAt: new Date().toISOString(),
      paymentMethod: 'mock',
      raw: data,
    };
  }

  verifySignature(_raw: unknown, _signature: string): boolean {
    return true;
  }

  async refund(request: RefundRequest): Promise<RefundResponse> {
    return {
      success: true,
      refundId: `mock_refund_${request.orderId}_${Date.now()}`,
    };
  }
}