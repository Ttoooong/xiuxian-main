// 支付网关统一抽象层
//
// 所有支付提供商实现此接口，工厂方法根据 PAYMENT_PROVIDER env 切换。
// 金额单位统一为**整数分**，避免浮点精度问题。

export interface PaymentOrder {
  orderId: string;
  amount: number;         // 整数分
  subject: string;
  description?: string;
  userId: string;
}

export interface PrepayResponse {
  success: boolean;
  prepayId?: string;
  /** 微信: 调起支付的 JSON 参数包 */
  payParams?: Record<string, string>;
  /** 支付宝: 调起支付的表单/字符串 */
  payBody?: string;
  error?: string;
}

export interface PaymentQuery {
  success: boolean;
  status: PaymentStatus;
  transactionId?: string;
  paidAmount?: number;
  paidAt?: string;
  error?: string;
}

export interface RefundRequest {
  orderId: string;
  refundAmount: number; // 整数分，≤ 原支付金额
  reason?: string;
}

export interface RefundResponse {
  success: boolean;
  refundId?: string;
  error?: string;
}

export interface CallbackResult {
  /** 平台 transaction_id（用于幂等去重） */
  transactionId: string;
  /** 商户订单号 */
  orderId: string;
  /** 实付金额（整数分） */
  paidAmount: number;
  /** 支付时间 ISO string */
  paidAt: string;
  /** 支付方式 */
  paymentMethod: string;
  /** 原始回调数据（审计用） */
  raw: unknown;
}

export type PaymentStatus = 'pending' | 'paid' | 'cancelled' | 'refunded';

export interface PaymentProvider {
  readonly name: string;

  /** 创建订单 → 获取 prepay 参数 */
  createOrder(order: PaymentOrder): Promise<PrepayResponse>;

  /** 主动查询订单状态（回调失败时降级） */
  queryOrder(orderId: string): Promise<PaymentQuery>;

  /** 解析并验证支付回调（headers 用于 v3 验签，如微信支付） */
  parseCallback(providerData: unknown, headers?: Record<string, string>): Promise<CallbackResult>;

  /** 验证回调签名（返回 true=合法） */
  verifySignature(raw: unknown, signature: string): boolean;

  /** 发起退款 */
  refund(request: RefundRequest): Promise<RefundResponse>;
}