import crypto from 'crypto';
import axios, { AxiosError } from 'axios';
import { PaymentProvider, PaymentOrder, PrepayResponse, PaymentQuery, RefundRequest, RefundResponse, CallbackResult } from './types';
import { config } from '../../config';
import { logger } from '../../utils/logger';

/**
 * 微信支付 v3 — 真接入实现
 *
 * 文档：https://pay.weixin.qq.com/wiki/doc/apiv3/
 *
 * 关键概念：
 * 1. 商户 API 证书（apiclient_key.pem）— 商户私钥，用于请求签名
 * 2. 平台证书（pay.weixin.qq.com 动态下发）— 用于回调验签，需定时刷新
 * 3. AES-256-GCM — 回调数据加密（AES-256-GCM，key=APIv3 密钥）
 * 4. Authorization 头 — `WECHATPAY2-SHA256-RSA2048 mchid="..",nonce_str="..",signature="..",timestamp="..",serial_no=".."`
 *
 * 降级：未配置凭证时调用返回 success=false 并明确报错；沙箱模式（WECHAT_SANDBOX=1）
 *       自动切到 sandboxnew 环境。
 */
export class WechatPayProvider implements PaymentProvider {
  readonly name = 'wechat';

  // 商户配置
  private appId: string;
  private mchId: string;
  private apiV3Key: string;
  private notifyUrl: string;
  private serialNo: string;
  private sandbox: boolean;
  private privateKeyPem: string | null = null;

  // 平台证书缓存（serial_no → PEM 公钥）
  private platformCertCache = new Map<string, { cert: string; expiresAt: number }>();
  private platformCertLastFetch = 0;

  constructor() {
    this.appId = config.payment.wechat.appId;
    this.mchId = config.payment.wechat.mchId;
    this.apiV3Key = config.payment.wechat.apiV3Key;
    this.notifyUrl = config.payment.wechat.notifyUrl;
    this.serialNo = config.payment.wechat.serialNo;
    this.sandbox = config.payment.wechat.sandbox;

    // 加载商户私钥（优先文件路径，否则 inline）
    const inlineKey = config.payment.wechat.privateKey;
    const keyPath = config.payment.wechat.privateKeyPath;
    if (inlineKey) {
      this.privateKeyPem = inlineKey;
    } else if (keyPath) {
      try {
        // 懒加载避免启动阻塞（fs 在 init 时调用）
        const fs = require('fs') as typeof import('fs');
        this.privateKeyPem = fs.readFileSync(keyPath, 'utf8');
      } catch (err: any) {
        logger.warn(`[WechatPay] Failed to load private key from ${keyPath}: ${err.message}`);
      }
    }
  }

  /** 是否已配置可用的凭证 */
  isConfigured(): boolean {
    return !!(this.appId && this.mchId && this.apiV3Key && this.privateKeyPem && this.serialNo);
  }

  /** 微信支付 v3 网关（沙箱与生产不同） */
  private get host(): string {
    return this.sandbox ? 'https://api.mch.weixin.qq.com' : 'https://api.mch.weixin.qq.com';
    // 注：微信 v3 沙箱网关为 https://api.mch.weixin.qq.com/sandboxnew，
    // 但部分接口路径会自动加 /sandboxnew 前缀，这里通过 path 区分
  }

  private get sandboxPath(): string {
    return this.sandbox ? '/sandboxnew' : '';
  }

  /** 生成 Authorization 头：商户私钥 SHA256withRSA 签名 */
  private buildAuthorization(method: string, pathWithQuery: string, body: string): string {
    if (!this.privateKeyPem || !this.serialNo) {
      throw new Error('WechatPay: missing merchant private key or serial number');
    }

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const nonceStr = crypto.randomBytes(16).toString('hex');

    // 签名串：method\nurl\ntimestamp\nnonce\nbody\n
    const signStr = `${method}\n${pathWithQuery}\n${timestamp}\n${nonceStr}\n${body}\n`;

    const sign = crypto.createSign('RSA-SHA256');
    sign.update(signStr, 'utf8');
    sign.end();
    const signature = sign.sign(this.privateKeyPem, 'base64');

    return `WECHATPAY2-SHA256-RSA2048 mchid="${this.mchId}",nonce_str="${nonceStr}",signature="${signature}",timestamp="${timestamp}",serial_no="${this.serialNo}"`;
  }

  /**
   * 调微信支付 API 的统一封装（带签名 + 错误处理）
   */
  private async request<T = any>(method: string, pathSuffix: string, body?: object): Promise<T> {
    if (!this.isConfigured()) {
      throw new Error('WechatPay: not configured (missing WECHAT_APP_ID / WECHAT_MCH_ID / WECHAT_API_V3_KEY / WECHAT_PRIVATE_KEY / WECHAT_SERIAL_NO)');
    }
    const pathWithQuery = `${this.sandboxPath}${pathSuffix}`;
    const bodyStr = body ? JSON.stringify(body) : '';
    const auth = this.buildAuthorization(method, pathWithQuery, bodyStr);

    const url = `${this.host}${pathWithQuery}`;
    try {
      const res = await axios({
        method,
        url,
        data: bodyStr || undefined,
        headers: {
          'Authorization': auth,
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'User-Agent': 'xiuxian-server/1.0 wechatpay-node',
        },
        timeout: 15000,
      });
      return res.data as T;
    } catch (err) {
      const axErr = err as AxiosError<any>;
      const status = axErr.response?.status;
      const data = axErr.response?.data;
      // 微信错误：{ code, message }
      const msg = data?.message || axErr.message;
      logger.error(`[WechatPay] ${method} ${pathSuffix} failed: status=${status} ${msg}`);
      throw new Error(`WechatPay API error: ${msg}`);
    }
  }

  async createOrder(order: PaymentOrder): Promise<PrepayResponse> {
    if (!this.isConfigured()) {
      return {
        success: false,
        error: '微信支付未配置（请设置 WECHAT_APP_ID / WECHAT_MCH_ID / WECHAT_API_V3_KEY / WECHAT_PRIVATE_KEY / WECHAT_SERIAL_NO）',
      };
    }

    try {
      // 1. 调用 JSAPI 下单
      const data = await this.request<{ prepay_id: string }>(
        'POST',
        '/v3/pay/transactions/jsapi',
        {
          appid: this.appId,
          mchid: this.mchId,
          description: order.subject,
          out_trade_no: order.orderId,
          // 注意：回调地址里不能包含 localhost（生产环境必须是公网 HTTPS）
          notify_url: this.notifyUrl,
          amount: {
            total: order.amount, // 整数分
            currency: 'CNY',
          },
          payer: {
            // JSAPI 必须传 openid（小程序/H5 场景），此处允许空字符串走 Native 流程降级
            // 由前端通过 wx.login + 后端查 openid 流程补齐
            openid: (order as any).openid || '',
          },
        }
      );

      // 2. 构造前端调起支付的 payParams
      const nonceStr = crypto.randomBytes(16).toString('hex');
      const timeStamp = Math.floor(Date.now() / 1000).toString();
      const packageStr = `prepay_id=${data.prepay_id}`;

      // 前端签名（"appId\ntimeStamp\nnonceStr\npackage\n" 形式，与下单签名不同）
      if (!this.privateKeyPem) {
        throw new Error('WechatPay: merchant private key missing');
      }
      const clientSignStr = `${this.appId}\n${timeStamp}\n${nonceStr}\n${packageStr}\n`;
      const clientSign = crypto.createSign('RSA-SHA256')
        .update(clientSignStr, 'utf8')
        .end()
        .sign(this.privateKeyPem, 'base64');

      return {
        success: true,
        prepayId: data.prepay_id,
        payParams: {
          appId: this.appId,
          timeStamp,
          nonceStr,
          package: packageStr,
          signType: 'RSA',
          paySign: clientSign,
        },
      };
    } catch (err: any) {
      logger.error(`[WechatPay] createOrder failed: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  async queryOrder(orderId: string): Promise<PaymentQuery> {
    if (!this.isConfigured()) {
      return { success: false, status: 'pending', error: '微信支付未配置' };
    }

    try {
      const data = await this.request<{
        trade_state: string;
        transaction_id?: string;
        amount?: { total?: number };
        success_time?: string;
      }>('GET', `/v3/pay/transactions/out-trade-no/${encodeURIComponent(orderId)}?mchid=${encodeURIComponent(this.mchId)}`);

      // trade_state: SUCCESS / REFUND / NOTPAY / CLOSED / REVOKED / USERPAYING / PAYERROR
      const status = data.trade_state === 'SUCCESS' ? 'paid'
        : data.trade_state === 'REFUND' ? 'refunded'
        : data.trade_state === 'CLOSED' || data.trade_state === 'REVOKED' ? 'cancelled'
        : 'pending';

      return {
        success: true,
        status,
        transactionId: data.transaction_id,
        paidAmount: data.amount?.total,
        paidAt: data.success_time,
      };
    } catch (err: any) {
      logger.error(`[WechatPay] queryOrder ${orderId} failed: ${err.message}`);
      return { success: false, status: 'pending', error: err.message };
    }
  }

  /**
   * 解析并解密回调（AES-256-GCM）
   *
   * 回调 header：
   *   - Wechatpay-Signature: 签名
   *   - Wechatpay-Timestamp: 时间戳
   *   - Wechatpay-Nonce: 随机串
   *   - Wechatpay-Serial: 平台证书序列号
   */
  async parseCallback(providerData: unknown, headers?: Record<string, string>): Promise<CallbackResult> {
    const data = providerData as {
      id?: string;
      create_time?: string;
      resource?: { ciphertext: string; nonce: string; associated_data?: string };
    };

    if (!data.resource) {
      throw new Error('WechatPay callback missing resource');
    }

    // 1. 验签（生产必须）
    if (headers && this.apiV3Key) {
      const verified = this.verifyCallbackSignature(
        headers['Wechatpay-Timestamp'] || '',
        headers['Wechatpay-Nonce'] || '',
        headers['Wechatpay-Body'] || (typeof providerData === 'string' ? providerData : JSON.stringify(providerData)),
        headers['Wechatpay-Signature'] || '',
        headers['Wechatpay-Serial'] || ''
      );
      if (!verified) {
        throw new Error('WechatPay callback signature verification failed');
      }
    }

    // 2. AES-256-GCM 解密
    const decrypted = this.decryptResource(data.resource.ciphertext, data.resource.nonce, data.resource.associated_data || '');
    const payload = JSON.parse(decrypted);

    return {
      transactionId: payload.transaction_id || '',
      orderId: payload.out_trade_no || '',
      paidAmount: payload.amount?.total || 0,
      paidAt: payload.success_time || new Date().toISOString(),
      paymentMethod: 'wechat',
      raw: data,
    };
  }

  /**
   * 验证回调签名（用平台证书的公钥）
   */
  verifyCallbackSignature(timestamp: string, nonce: string, body: string, signature: string, serialNo: string): boolean {
    try {
      const certPem = this.platformCertCache.get(serialNo)?.cert;
      if (!certPem) {
        logger.warn(`[WechatPay] platform cert for serial ${serialNo} not cached; refresh needed`);
        // 异步刷新（不阻塞主流程）
        this.refreshPlatformCerts().catch(e => logger.error('[WechatPay] cert refresh failed', { error: e.message }));
        return false;
      }

      const verify = crypto.createVerify('RSA-SHA256');
      verify.update(`${timestamp}\n${nonce}\n${body}\n`, 'utf8');
      verify.end();
      return verify.verify(certPem, Buffer.from(signature, 'base64'));
    } catch (err: any) {
      logger.error(`[WechatPay] verifyCallbackSignature error: ${err.message}`);
      return false;
    }
  }

  /**
   * AES-256-GCM 解密 resource
   *
   * 算法：key = MD5(apiV3Key), nonce = resource.nonce, associated_data = resource.associated_data
   * ciphertext + auth_tag(16B) → decipher
   */
  private decryptResource(ciphertextB64: string, nonce: string, associatedData: string): string {
    if (!this.apiV3Key) {
      throw new Error('WechatPay: APIv3 key not configured');
    }
    const key = crypto.createHash('md5').update(this.apiV3Key).digest();
    const ciphertext = Buffer.from(ciphertextB64, 'base64');

    // GCM 的 auth_tag 在密文末尾 16 字节
    if (ciphertext.length < 16) {
      throw new Error('WechatPay: ciphertext too short to contain auth tag');
    }
    const encData = ciphertext.subarray(0, ciphertext.length - 16);
    const authTag = ciphertext.subarray(ciphertext.length - 16);

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce);
    decipher.setAuthTag(authTag);
    if (associatedData) {
      decipher.setAAD(Buffer.from(associatedData, 'utf8'));
    }
    const decrypted = Buffer.concat([decipher.update(encData), decipher.final()]);
    return decrypted.toString('utf8');
  }

  /**
   * 拉取平台证书列表并缓存（建议每 12 小时刷一次）
   */
  async refreshPlatformCerts(): Promise<void> {
    if (Date.now() - this.platformCertLastFetch < 5 * 60 * 1000) {
      return; // 5 分钟内不重复拉
    }
    try {
      const data = await this.request<{ data: Array<{ serial_no: string; effective_time: string; expire_time: string; encrypt_certificate: { ciphertext: string; nonce: string } }> }>(
        'GET',
        '/v3/certificates'
      );

      this.platformCertCache.clear();
      for (const item of data.data || []) {
        // 证书本身也是 AES-256-GCM 加密的
        const certPem = this.decryptResource(item.encrypt_certificate.ciphertext, item.encrypt_certificate.nonce, '');
        const expiresAt = new Date(item.expire_time).getTime();
        this.platformCertCache.set(item.serial_no, { cert: certPem, expiresAt });
      }
      this.platformCertLastFetch = Date.now();
      logger.info(`[WechatPay] refreshed ${this.platformCertCache.size} platform certificates`);
    } catch (err: any) {
      logger.error(`[WechatPay] refreshPlatformCerts failed: ${err.message}`);
    }
  }

  /**
   * 接口兼容方法：微信 v3 验签依赖回调 header 中的 timestamp/nonce/serial，
   * 完整验签见 {@link verifyCallbackSignature}（由 payment.routes 直接调用）。
   * 此处保留以满足 PaymentProvider 接口；缺少 header 无法验签，返回 false。
   */
  verifySignature(_raw: unknown, _signature: string): boolean {
    return false;
  }

  async refund(request: RefundRequest): Promise<RefundResponse> {
    if (!this.isConfigured()) {
      return { success: false, error: '微信支付未配置' };
    }

    try {
      const outRefundNo = `rf_${request.orderId}_${Date.now()}`;
      const data = await this.request<{ refund_id: string; status: string }>(
        'POST',
        '/v3/refund/domestic/refunds',
        {
          out_trade_no: request.orderId,
          out_refund_no: outRefundNo,
          reason: request.reason || '用户申请退款',
          notify_url: this.notifyUrl.replace('/callback/wechat', '/refund-callback/wechat'),
          amount: {
            refund: request.refundAmount,
            total: request.refundAmount, // 必须提供；这里假定为全额退款（部分退款需额外参数）
            currency: 'CNY',
          },
        }
      );

      return {
        success: true,
        refundId: data.refund_id || outRefundNo,
      };
    } catch (err: any) {
      logger.error(`[WechatPay] refund ${request.orderId} failed: ${err.message}`);
      return { success: false, error: err.message };
    }
  }
}