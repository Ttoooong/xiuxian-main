import crypto from 'crypto';
import axios from 'axios';
import qs from 'querystring';
import { PaymentProvider, PaymentOrder, PrepayResponse, PaymentQuery, RefundRequest, RefundResponse, CallbackResult } from './types';
import { config } from '../../config';
import { logger } from '../../utils/logger';

/**
 * 支付宝 — 真接入实现
 *
 * 文档：https://opendocs.alipay.com/
 *
 * 关键概念：
 * 1. 应用私钥（RSA2 2048 位）— 用于请求签名
 * 2. 支付宝公钥 — 用于回调验签（注意：不是应用公钥！）
 * 3. 签名算法：RSA2 = SHA256withRSA
 * 4. 网关：https://openapi.alipay.com/gateway.do（沙箱：https://openapi.alipaydev.com/gateway.do）
 * 5. 接口：alipay.trade.page.pay（PC 网页）/ alipay.trade.wap.pay（H5）/ alipay.trade.app.pay（APP）
 *
 * 降级：未配置凭证时返回 success=false。
 */
export class AlipayProvider implements PaymentProvider {
  readonly name = 'alipay';

  private appId: string;
  private notifyUrl: string;
  private gateway: string;
  private sandbox: boolean;
  private privateKeyPem: string | null = null;
  private alipayPublicKeyPem: string | null = null;

  constructor() {
    this.appId = config.payment.alipay.appId;
    this.notifyUrl = config.payment.alipay.notifyUrl;
    this.gateway = config.payment.alipay.gateway;
    this.sandbox = config.payment.alipay.sandbox;

    // 加载应用私钥（优先文件路径，否则 inline）
    const inlinePrivate = config.payment.alipay.privateKey;
    const pathPrivate = config.payment.alipay.privateKeyPath;
    if (inlinePrivate) {
      this.privateKeyPem = inlinePrivate;
    } else if (pathPrivate) {
      try {
        const fs = require('fs') as typeof import('fs');
        this.privateKeyPem = fs.readFileSync(pathPrivate, 'utf8');
      } catch (err: any) {
        logger.warn(`[Alipay] Failed to load private key from ${pathPrivate}: ${err.message}`);
      }
    }

    // 加载支付宝公钥（用于验签）
    const inlinePublic = config.payment.alipay.alipayPublicKey;
    const pathPublic = config.payment.alipay.alipayPublicKeyPath;
    if (inlinePublic) {
      this.alipayPublicKeyPem = inlinePublic;
    } else if (pathPublic) {
      try {
        const fs = require('fs') as typeof import('fs');
        this.alipayPublicKeyPem = fs.readFileSync(pathPublic, 'utf8');
      } catch (err: any) {
        logger.warn(`[Alipay] Failed to load alipay public key from ${pathPublic}: ${err.message}`);
      }
    }
  }

  /** 是否已配置可用的凭证 */
  isConfigured(): boolean {
    return !!(this.appId && this.privateKeyPem && this.alipayPublicKeyPem);
  }

  /** 沙箱自动切网关 */
  private get realGateway(): string {
    return this.sandbox ? 'https://openapi.alipaydev.com/gateway.do' : this.gateway;
  }

  /**
   * 支付宝 v2 签名（RSA2 / SHA256withRSA）
   *
   * 签名步骤：
   * 1. 筛选 + 排序参数（排除 sign / sign_type / 空值）
   * 2. 拼接成 key1=value1&key2=value2 形式
   * 3. 用应用私钥 sign 整个字符串
   */
  signParams(params: Record<string, string | number>): string {
    if (!this.privateKeyPem) {
      throw new Error('Alipay: missing app private key');
    }
    const filtered = Object.entries(params)
      .filter(([_, v]) => v !== '' && v !== null && v !== undefined && _ !== 'sign' && _ !== 'sign_type')
      .sort(([a], [b]) => a.localeCompare(b));

    const signStr = filtered.map(([k, v]) => `${k}=${v}`).join('&');

    const sign = crypto.createSign('RSA-SHA256');
    sign.update(signStr, 'utf8');
    sign.end();
    return sign.sign(this.privateKeyPem, 'base64');
  }

  /**
   * 调支付宝 OpenAPI
   */
  private async request<T = any>(method: string, bizMethod: string, bizContent: object): Promise<T> {
    if (!this.isConfigured()) {
      throw new Error('Alipay: not configured');
    }
    const params: Record<string, string> = {
      app_id: this.appId,
      method: bizMethod,
      format: 'JSON',
      charset: 'utf-8',
      sign_type: 'RSA2',
      timestamp: new Date().toISOString().replace(/[TZ]/g, ' ').trim(),
      version: '1.0',
      biz_content: JSON.stringify(bizContent),
    };
    params.sign = this.signParams(params);

    try {
      const res = await axios({
        method,
        url: this.realGateway,
        data: qs.stringify(params),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
        timeout: 15000,
      });
      // 支付宝返回纯 JSON 字符串（非标准 JSON-RPC 包装）
      return typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
    } catch (err: any) {
      logger.error(`[Alipay] ${bizMethod} failed: ${err.message}`);
      throw err;
    }
  }

  async createOrder(order: PaymentOrder): Promise<PrepayResponse> {
    if (!this.isConfigured()) {
      return {
        success: false,
        error: '支付宝未配置（请设置 ALIPAY_APP_ID / ALIPAY_PRIVATE_KEY / ALIPAY_PUBLIC_KEY）',
      };
    }

    try {
      const bizContent = {
        out_trade_no: order.orderId,
        total_amount: (order.amount / 100).toFixed(2),
        subject: order.subject,
        product_code: 'FAST_INSTANT_TRADE_PAY',
        // 可选：超时时间
        timeout_express: '30m',
      };

      // 构造表单提交 HTML/字符串（用于 PC 网页支付场景）
      const params: Record<string, string> = {
        app_id: this.appId,
        method: 'alipay.trade.page.pay',
        format: 'JSON',
        charset: 'utf-8',
        sign_type: 'RSA2',
        timestamp: new Date().toISOString().replace(/[TZ]/g, ' ').trim(),
        version: '1.0',
        notify_url: this.notifyUrl,
        biz_content: JSON.stringify(bizContent),
      };
      params.sign = this.signParams(params);

      const payBody = qs.stringify(params);

      return {
        success: true,
        prepayId: `ali_${order.orderId}`,
        payBody,
        payParams: params,
      };
    } catch (err: any) {
      logger.error(`[Alipay] createOrder failed: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  async queryOrder(orderId: string): Promise<PaymentQuery> {
    if (!this.isConfigured()) {
      return { success: false, status: 'pending', error: '支付宝未配置' };
    }

    try {
      const data = await this.request<{
        trade_status?: string;
        trade_no?: string;
        total_amount?: string;
        send_pay_date?: string;
      }>('POST', 'alipay.trade.query', { out_trade_no: orderId });

      // trade_status: WAIT_BUYER_PAY / TRADE_CLOSED / TRADE_SUCCESS / TRADE_FINISHED
      const status = (data.trade_status === 'TRADE_SUCCESS' || data.trade_status === 'TRADE_FINISHED')
        ? 'paid'
        : data.trade_status === 'TRADE_CLOSED' ? 'cancelled'
        : 'pending';

      return {
        success: true,
        status,
        transactionId: data.trade_no,
        paidAmount: data.total_amount ? Math.round(parseFloat(data.total_amount) * 100) : undefined,
        paidAt: data.send_pay_date,
      };
    } catch (err: any) {
      logger.error(`[Alipay] queryOrder ${orderId} failed: ${err.message}`);
      return { success: false, status: 'pending', error: err.message };
    }
  }

  async parseCallback(providerData: unknown): Promise<CallbackResult> {
    const data = providerData as Record<string, string>;
    return {
      transactionId: data.trade_no || '',
      orderId: data.out_trade_no || '',
      paidAmount: data.total_amount ? Math.round(parseFloat(data.total_amount) * 100) : 0,
      paidAt: data.gmt_payment || data.notify_time || new Date().toISOString(),
      paymentMethod: 'alipay',
      raw: data,
    };
  }

  /**
   * 验证回调签名（用支付宝公钥）
   *
   * 支付宝回调是 application/x-www-form-urlencoded 表单，包含 sign 字段。
   * 验证步骤与请求签名相同（用支付宝公钥 verify 而非应用私钥 sign）
   */
  verifySignature(raw: unknown, signature: string): boolean {
    if (!this.alipayPublicKeyPem || !signature) {
      // Mock / 未配置模式
      return true;
    }
    try {
      const params = raw as Record<string, string>;
      const filtered = Object.entries(params)
        .filter(([_, v]) => v !== '' && v !== null && v !== undefined && _ !== 'sign' && _ !== 'sign_type')
        .sort(([a], [b]) => a.localeCompare(b));
      const signStr = filtered.map(([k, v]) => `${k}=${v}`).join('&');

      const verify = crypto.createVerify('RSA-SHA256');
      verify.update(signStr, 'utf8');
      verify.end();
      return verify.verify(this.alipayPublicKeyPem, Buffer.from(signature, 'base64'));
    } catch (err: any) {
      logger.error(`[Alipay] verifySignature error: ${err.message}`);
      return false;
    }
  }

  async refund(request: RefundRequest): Promise<RefundResponse> {
    if (!this.isConfigured()) {
      return { success: false, error: '支付宝未配置' };
    }

    try {
      const outRequestNo = `rf_${request.orderId}_${Date.now()}`;
      const data = await this.request<{ trade_no?: string; refund_fee?: string }>(
        'POST',
        'alipay.trade.refund',
        {
          out_trade_no: request.orderId,
          refund_amount: (request.refundAmount / 100).toFixed(2),
          refund_reason: request.reason || '用户申请退款',
          out_request_no: outRequestNo,
        }
      );

      return {
        success: true,
        refundId: outRequestNo,
      };
    } catch (err: any) {
      logger.error(`[Alipay] refund ${request.orderId} failed: ${err.message}`);
      return { success: false, error: err.message };
    }
  }
}