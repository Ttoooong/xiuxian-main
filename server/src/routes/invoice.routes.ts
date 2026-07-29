import { Router } from 'express';
import crypto from 'crypto';
import { invoiceService } from '../services/invoice.service';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate } from '../validators';
import { config } from '../config';
import { logger } from '../utils/logger';
import Joi from 'joi';

const applySchema = Joi.object({
  order_id: Joi.string().uuid().required().messages({
    'string.empty': '请选择订单',
    'any.required': '请选择订单',
  }),
  tax_number: Joi.string().required().messages({
    'string.empty': '请输入税号',
    'any.required': '请输入税号',
  }),
  company_name: Joi.string().required().messages({
    'string.empty': '请输入公司名称',
    'any.required': '请输入公司名称',
  }),
  email: Joi.string().email().required().messages({
    'string.email': '邮箱格式不正确',
    'any.required': '请输入邮箱',
  }),
}).options({ stripUnknown: true });

const router = Router();

/**
 * 发票平台异步开票回调（公开端点，平台服务器直连，不走用户鉴权）
 *
 * 验签：平台在 header `x-invoice-signature` 里带 HMAC-SHA256(rawBody, callbackSecret)。
 * 未配置 callbackSecret 时（mock/沙箱）跳过验签。
 */
router.post('/callback', async (req, res) => {
  const secret = config.payment.invoice.callbackSecret;
  if (secret) {
    const signature = req.header('x-invoice-signature') || '';
    const raw = req.rawBody || JSON.stringify(req.body);
    const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      logger.warn(`[Invoice] 回调验签失败: sig=${signature}`);
      res.status(401).json({ code: 401, message: 'invalid signature', timestamp: Date.now() });
      return;
    }
  }

  const serialNo = req.body.serial_no || req.body.serialNo;
  const rawStatus = req.body.status;
  const pdfUrl = req.body.pdf_url || req.body.pdfUrl;
  if (!serialNo) {
    res.status(400).json({ code: 400, message: 'missing serial_no', timestamp: Date.now() });
    return;
  }

  const status: 'issued' | 'failed' = rawStatus === 'issued' ? 'issued' : 'failed';
  try {
    await invoiceService.handlePlatformCallback(serialNo, status, pdfUrl);
    logger.info(`[Invoice] 回调处理成功: serial_no=${serialNo}, status=${status}`);
  } catch (err: any) {
    logger.error(`[Invoice] 回调处理失败: serial_no=${serialNo}`, { error: err.message });
  }

  // 平台约定：始终返回 200，避免重复回调风暴
  res.json({ code: 0, message: 'success', timestamp: Date.now() });
});

router.use(authMiddleware);

// 申请发票
router.post('/apply', validate(applySchema), async (req, res) => {
  const userId = req.userId!;
  const { order_id, tax_number, company_name, email } = req.body;

  const invoice = await invoiceService.apply({
    userId,
    orderId: order_id,
    taxNumber: tax_number,
    companyName: company_name,
    email,
  });

  res.status(201).json({
    code: 0,
    message: '发票申请成功',
    data: invoice,
    timestamp: Date.now(),
  });
});

// 获取发票列表
router.get('/', async (req, res) => {
  const userId = req.userId!;
  const invoices = await invoiceService.getUserInvoices(userId);

  res.json({
    code: 0,
    message: 'success',
    data: invoices,
    timestamp: Date.now(),
  });
});

// 获取发票详情
router.get('/:invoiceId', async (req, res) => {
  const userId = req.userId!;
  const { invoiceId } = req.params;

  const invoice = await invoiceService.getInvoice(invoiceId, userId);
  if (!invoice) {
    res.status(404).json({ code: 404, message: '发票不存在', timestamp: Date.now() });
    return;
  }

  res.json({
    code: 0,
    message: 'success',
    data: invoice,
    timestamp: Date.now(),
  });
});

export default router;