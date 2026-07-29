import db from '../models/database';
import { v4 as uuidv4 } from 'uuid';
import { withTransaction } from '../models/database';
import { ValidationError, NotFoundError } from '../utils/errors';
import { config } from '../config';
import { logger } from '../utils/logger';
import crypto from 'crypto';
import axios from 'axios';

export interface Invoice {
  id: string;
  user_id: string;
  order_id: string;
  amount: number;
  tax_number: string;
  company_name: string;
  email: string;
  status: string;       // pending, issued, failed
  invoice_url: string | null;
  created_at: string;
  issued_at: string | null;
  // 平台凭证
  invoice_serial_no?: string | null;  // 发票号码
  invoice_code?: string | null;       // 发票代码
}

/**
 * 发票平台适配器接口
 * 各平台（百望云/票易通/高灯等）实现此接口
 */
export interface InvoicePlatform {
  readonly name: string;
  isConfigured(): boolean;
  /** 申请开票 → 返回平台发票申请单号 */
  issueInvoice(req: InvoiceApplyRequest): Promise<{ serialNo: string; invoiceNo?: string }>;
  /** 异步查询开票结果 */
  queryInvoiceStatus(serialNo: string): Promise<{ status: 'pending' | 'issued' | 'failed'; pdfUrl?: string; invoiceNo?: string; invoiceCode?: string }>;
}

export interface InvoiceApplyRequest {
  invoiceId: string;
  orderId: string;
  amount: number;        // 整数分
  taxNumber: string;     // 税号
  companyName: string;
  email: string;
  buyerName?: string;
  buyerPhone?: string;
}

/**
 * 百望云 / 票易通 实现
 *
 * 文档参考：
 * - 百望云：https://openapi.baiwang.com/
 * - 票易通：类似 OAuth2 + 订单开票接口
 */
class PiaoyitongInvoicePlatform implements InvoicePlatform {
  readonly name = 'piaoyitong';
  private appKey: string;
  private appSecret: string;
  private sellerId: string;
  private endpoint: string;
  private accessToken: string | null = null;
  private tokenExpiresAt = 0;

  constructor() {
    this.appKey = config.payment.invoice.piaoyitong.appKey;
    this.appSecret = config.payment.invoice.piaoyitong.appSecret;
    this.sellerId = config.payment.invoice.piaoyitong.sellerId;
    this.endpoint = config.payment.invoice.piaoyitong.endpoint;
  }

  isConfigured(): boolean {
    return !!(this.appKey && this.appSecret && this.sellerId);
  }

  /** 拿 access_token（缓存 2h） */
  private async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiresAt) {
      return this.accessToken;
    }
    if (!this.isConfigured()) throw new Error('票易通未配置');

    try {
      const res = await axios.post(`${this.endpoint}/oauth/token`, {
        grant_type: 'client_credentials',
        client_id: this.appKey,
        client_secret: this.appSecret,
      }, { timeout: 10000 });

      const data = res.data as { access_token?: string; expires_in?: number; error?: string };
      if (data.error || !data.access_token) {
        throw new Error(`票易通获取 access_token 失败: ${data.error}`);
      }
      this.accessToken = data.access_token;
      this.tokenExpiresAt = Date.now() + (data.expires_in || 7200) * 1000 - 60_000; // 提前 1 分钟过期
      return this.accessToken;
    } catch (err: any) {
      throw new Error(`票易通 token 端点错误: ${err.response?.data?.error || err.message}`);
    }
  }

  async issueInvoice(req: InvoiceApplyRequest): Promise<{ serialNo: string; invoiceNo?: string }> {
    if (!this.isConfigured()) throw new Error('票易通未配置');
    const token = await this.getAccessToken();

    // 百望云开票请求示例（实际字段以文档为准）
    const payload = {
      seller_tax_no: this.sellerId,
      buyer_tax_no: req.taxNumber,
      buyer_name: req.companyName,
      buyer_email: req.email,
      invoice_type: '02', // 02 = 增值税电子普通发票
      order_no: req.orderId,
      serial_no: req.invoiceId,
      // 金额（元）
      amount: (req.amount / 100).toFixed(2),
      tax_rate: '0.06',
      // 商品明细
      items: [
        {
          name: 'VIP会员服务',
          quantity: 1,
          unit_price: (req.amount / 100).toFixed(2),
          amount: (req.amount / 100).toFixed(2),
          tax_rate: '0.06',
        },
      ],
    };

    try {
      const res = await axios.post(`${this.endpoint}/api/v1/invoice/issue`, payload, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      });
      const data = res.data as { serial_no?: string; invoice_no?: string; error?: string };
      if (data.error || !data.serial_no) {
        throw new Error(`票易通开票失败: ${data.error}`);
      }
      return { serialNo: data.serial_no, invoiceNo: data.invoice_no };
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message;
      throw new Error(`票易通开票请求错误: ${msg}`);
    }
  }

  async queryInvoiceStatus(serialNo: string): Promise<{ status: 'pending' | 'issued' | 'failed'; pdfUrl?: string; invoiceNo?: string; invoiceCode?: string }> {
    if (!this.isConfigured()) throw new Error('票易通未配置');
    const token = await this.getAccessToken();

    try {
      const res = await axios.get(`${this.endpoint}/api/v1/invoice/status`, {
        params: { serial_no: serialNo },
        headers: { Authorization: `Bearer ${token}` },
        timeout: 10000,
      });
      const data = res.data as { status?: string; pdf_url?: string; invoice_no?: string; invoice_code?: string };
      const status = data.status === 'issued' ? 'issued'
        : data.status === 'failed' ? 'failed'
        : 'pending';
      return {
        status,
        pdfUrl: data.pdf_url,
        invoiceNo: data.invoice_no,
        invoiceCode: data.invoice_code,
      };
    } catch (err: any) {
      throw new Error(`票易通查询失败: ${err.response?.data?.error || err.message}`);
    }
  }
}

/** Mock 平台（开发/沙箱） */
class MockInvoicePlatform implements InvoicePlatform {
  readonly name = 'mock';
  private issuedInvoices = new Map<string, { status: 'pending' | 'issued' | 'failed'; pdfUrl?: string }>();

  isConfigured(): boolean { return true; }

  async issueInvoice(req: InvoiceApplyRequest): Promise<{ serialNo: string }> {
    // 模拟异步开票：2 秒后自动 issued
    const serialNo = `mock_${req.invoiceId}`;
    this.issuedInvoices.set(serialNo, { status: 'pending' });
    setTimeout(() => {
      this.issuedInvoices.set(serialNo, {
        status: 'issued',
        pdfUrl: `https://mock-invoice.local/${req.invoiceId}.pdf`,
      });
    }, 2000);
    return { serialNo };
  }

  async queryInvoiceStatus(serialNo: string): Promise<{ status: 'pending' | 'issued' | 'failed'; pdfUrl?: string }> {
    return this.issuedInvoices.get(serialNo) || { status: 'pending' };
  }
}

/** 平台工厂 */
function getInvoicePlatform(): InvoicePlatform {
  const provider = config.payment.invoice.provider;
  if (provider === 'piaoyitong') {
    const p = new PiaoyitongInvoicePlatform();
    return p.isConfigured() ? p : new MockInvoicePlatform();
  }
  return new MockInvoicePlatform();
}

export class InvoiceService {
  private platform: InvoicePlatform;

  constructor() {
    this.platform = getInvoicePlatform();
    logger.info(`[Invoice] Using platform: ${this.platform.name}`);
  }

  // 申请发票
  async apply(data: {
    userId: string;
    orderId: string;
    taxNumber: string;
    companyName: string;
    email: string;
  }): Promise<Invoice> {
    // 验证订单
    const order = await db.get('SELECT * FROM orders WHERE id = ? AND user_id = ?', [data.orderId, data.userId]) as any;
    if (!order) throw new NotFoundError('订单不存在');
    if (order.status !== 'paid') throw new ValidationError('订单未支付，无法开票');

    // 验证税号格式（中国企业税号 18 位 + 校验码）
    if (!/^[0-9A-Z]{15,20}$/.test(data.taxNumber.toUpperCase())) {
      throw new ValidationError('税号格式不正确');
    }

    // 检查重复申请
    const existing = await db.get('SELECT id FROM invoices WHERE order_id = ?', [data.orderId]);
    if (existing) throw new ValidationError('该订单已申请发票');

    const id = uuidv4();
    const now = new Date().toISOString();

    await db.run(
      `INSERT INTO invoices (id, user_id, order_id, amount, tax_number, company_name, email, status, invoice_url, created_at, issued_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', NULL, ?, NULL)`,
      [id, data.userId, data.orderId, order.amount, data.taxNumber, data.companyName, data.email, now]
    );

    // 异步触发开票
    this.issueInvoice(id).catch(err => {
      logger.error(`[Invoice] 异步开票失败: ${id}`, { error: err.message });
    });

    return (await db.get('SELECT * FROM invoices WHERE id = ?', [id])) as Invoice;
  }

  // 异步开票（调平台 API）
  private async issueInvoice(invoiceId: string): Promise<void> {
    try {
      const invoice = await db.get('SELECT * FROM invoices WHERE id = ?', [invoiceId]) as Invoice | null;
      if (!invoice) return;

      // 调平台 API
      const { serialNo } = await this.platform.issueInvoice({
        invoiceId,
        orderId: invoice.order_id,
        amount: invoice.amount,
        taxNumber: invoice.tax_number,
        companyName: invoice.company_name,
        email: invoice.email,
      });

      // 保存平台发票申请单号
      await db.run(
        `UPDATE invoices SET invoice_serial_no = ? WHERE id = ?`,
        [serialNo, invoiceId]
      );

      // 异步轮询开票结果
      this.pollInvoiceStatus(invoiceId, serialNo).catch(err => {
        logger.error(`[Invoice] 轮询失败: ${invoiceId}`, { error: err.message });
      });
    } catch (err: any) {
      await db.run(
        `UPDATE invoices SET status = 'failed' WHERE id = ?`,
        [invoiceId]
      );
      logger.error(`[Invoice] 开票失败: ${invoiceId}`, { error: err.message });
    }
  }

  // 异步轮询（最多 5 次，每次间隔 3 秒）
  private async pollInvoiceStatus(invoiceId: string, serialNo: string, maxAttempts = 5): Promise<void> {
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise(resolve => setTimeout(resolve, 3000));
      try {
        const result = await this.platform.queryInvoiceStatus(serialNo);
        if (result.status === 'issued' && result.pdfUrl) {
          await db.run(
            `UPDATE invoices SET status = 'issued', invoice_url = ?, invoice_serial_no = ?, invoice_code = ?, issued_at = ? WHERE id = ?`,
            [result.pdfUrl, serialNo, result.invoiceCode || null, new Date().toISOString(), invoiceId]
          );
          logger.info(`[Invoice] 开票成功: ${invoiceId}, pdf=${result.pdfUrl}`);
          return;
        }
        if (result.status === 'failed') {
          await db.run(`UPDATE invoices SET status = 'failed' WHERE id = ?`, [invoiceId]);
          logger.warn(`[Invoice] 开票失败: ${invoiceId}`);
          return;
        }
      } catch (err: any) {
        logger.warn(`[Invoice] 轮询异常 (${i + 1}/${maxAttempts}): ${err.message}`);
      }
    }
    // 超过最大尝试次数，标记为需要人工介入
    logger.warn(`[Invoice] 轮询超时: ${invoiceId}（平台 serial_no=${serialNo}），需要人工跟进`);
  }

  /** 平台回调更新发票状态（由 invoice.routes.ts 暴露） */
  async handlePlatformCallback(serialNo: string, status: 'issued' | 'failed', pdfUrl?: string): Promise<void> {
    if (status === 'issued' && pdfUrl) {
      await db.run(
        `UPDATE invoices SET status = 'issued', invoice_url = ?, issued_at = ? WHERE invoice_serial_no = ?`,
        [pdfUrl, new Date().toISOString(), serialNo]
      );
    } else {
      await db.run(
        `UPDATE invoices SET status = 'failed' WHERE invoice_serial_no = ?`,
        [serialNo]
      );
    }
  }

  // 获取用户发票列表
  async getUserInvoices(userId: string): Promise<Invoice[]> {
    return await db.all(
      'SELECT * FROM invoices WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    ) as Invoice[];
  }

  // 获取发票详情
  async getInvoice(invoiceId: string, userId: string): Promise<Invoice | null> {
    return await db.get(
      'SELECT * FROM invoices WHERE id = ? AND user_id = ?',
      [invoiceId, userId]
    ) as Invoice | null;
  }
}

export const invoiceService = new InvoiceService();