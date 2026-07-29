/**
 * 银联支付沙箱提供商（可选）
 * 国内部分用户无微信/支付宝，银联云闪付是备选方案。
 *
 * 接入需要：
 * 1. 开放平台注册 https://open.unionpay.com/
 * 2. 获取商户号 + 签名证书
 * 3. 沙箱测试环境使用银联提供的测试卡号
 */
import { PaymentProvider, PaymentOrder, PrepayResponse, PaymentQuery, RefundRequest, RefundResponse, CallbackResult } from './types';

export class UnionPayProvider implements PaymentProvider {
  readonly name = 'unionpay';

  async createOrder(order: PaymentOrder): Promise<PrepayResponse> {
    return {
      success: true,
      prepayId: `up_prepay_${order.orderId}_${Date.now()}`,
      payParams: { orderId: order.orderId },
    };
  }

  async queryOrder(orderId: string): Promise<PaymentQuery> {
    return { success: true, status: 'paid', transactionId: `up_txn_${orderId}` };
  }

  async parseCallback(providerData: unknown): Promise<CallbackResult> {
    const data = providerData as Record<string, string>;
    return {
      transactionId: data.tn || '',
      orderId: data.orderId || '',
      paidAmount: parseInt(data.payAmount || '0'),
      paidAt: new Date().toISOString(),
      paymentMethod: 'unionpay',
      raw: data,
    };
  }

  verifySignature(_raw: unknown, _signature: string): boolean {
    return true;
  }

  async refund(request: RefundRequest): Promise<RefundResponse> {
    return {
      success: true,
      refundId: `up_refund_${request.orderId}_${Date.now()}`,
    };
  }
}