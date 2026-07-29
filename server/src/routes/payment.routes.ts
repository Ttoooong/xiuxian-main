import { Router } from 'express';
import { orderService } from '../services/order.service';
import { getPaymentProvider } from '../services/payment';
import { logger } from '../utils/logger';

const router = Router();

/**
 * 微信支付回调
 * POST /payment/callback/wechat
 *
 * 微信 v3 回调 header：
 *   - Wechatpay-Signature: 签名
 *   - Wechatpay-Timestamp: 时间戳
 *   - Wechatpay-Nonce: 随机串
 *   - Wechatpay-Serial: 平台证书序列号
 *   - Wechatpay-Body: 原始 body（某些代理会保留原 body）
 */
router.post('/callback/wechat', async (req, res) => {
  try {
    const provider = getPaymentProvider();

    // 微信回调的 body 必须是原始 JSON 字符串（验签和 AES 解密都需要）
    const rawBody = (req as any).rawBody as string || JSON.stringify(req.body);
    const signature = req.headers['wechatpay-signature'] as string || '';
    const timestamp = req.headers['wechatpay-timestamp'] as string || '';
    const nonce = req.headers['wechatpay-nonce'] as string || '';
    const serial = req.headers['wechatpay-serial'] as string || '';

    // 1. 验签（如 provider 支持显式验签则调它；否则 verifySignature 内部完成）
    if (typeof (provider as any).verifyCallbackSignature === 'function' && (provider as any).isConfigured?.()) {
      const ok = (provider as any).verifyCallbackSignature(timestamp, nonce, rawBody, signature, serial);
      if (!ok) {
        logger.warn(`[Payment] 微信回调验签失败: order=${(req.body as any)?.resource?.ciphertext?.slice(0, 20)}...`);
        res.status(401).json({ code: 'FAIL', message: '验签失败' });
        return;
      }
    } else if (!provider.verifySignature(req.body, signature)) {
      // Mock / fallback 路径
      res.status(401).json({ code: 401, message: '签名验证失败' });
      return;
    }

    // 2. 解析 + AES 解密
    const callbackData = await provider.parseCallback(req.body, {
      'Wechatpay-Timestamp': timestamp,
      'Wechatpay-Nonce': nonce,
      'Wechatpay-Signature': signature,
      'Wechatpay-Serial': serial,
      'Wechatpay-Body': rawBody,
    });

    const order = await orderService.handlePaymentCallback(callbackData.orderId, {
      transactionId: callbackData.transactionId,
      paidAmount: callbackData.paidAmount,
      paidAt: callbackData.paidAt,
      paymentMethod: 'wechat',
    });

    logger.info(`[Payment] 微信回调成功: order=${order.id}, txn=${callbackData.transactionId}`);
    res.json({ code: 'SUCCESS', message: '成功' });
  } catch (err: any) {
    logger.error(`[Payment] 微信回调失败: ${err.message}`);
    res.status(500).json({ code: 'FAIL', message: err.message });
  }
});

/**
 * 支付宝回调
 * POST /payment/callback/alipay
 */
router.post('/callback/alipay', async (req, res) => {
  try {
    const provider = getPaymentProvider();
    const sign = req.body.sign || '';

    if (!provider.verifySignature(req.body, sign)) {
      res.status(401).json({ code: 401, message: '签名验证失败' });
      return;
    }

    const callbackData = await provider.parseCallback(req.body);
    const order = await orderService.handlePaymentCallback(callbackData.orderId, {
      transactionId: callbackData.transactionId,
      paidAmount: callbackData.paidAmount,
      paidAt: callbackData.paidAt,
      paymentMethod: 'alipay',
    });

    logger.info(`[Payment] 支付宝回调成功: order=${order.id}, txn=${callbackData.transactionId}`);
    res.json({ code: 'SUCCESS', message: '成功' });
  } catch (err: any) {
    logger.error(`[Payment] 支付宝回调失败: ${err.message}`);
    res.status(500).json({ code: 'FAIL', message: err.message });
  }
});

/**
 * 微信退款回调
 * POST /payment/refund-callback/wechat
 */
router.post('/refund-callback/wechat', async (req, res) => {
  try {
    const provider = getPaymentProvider();
    const rawBody = (req as any).rawBody as string || JSON.stringify(req.body);
    const signature = req.headers['wechatpay-signature'] as string || '';
    const timestamp = req.headers['wechatpay-timestamp'] as string || '';
    const nonce = req.headers['wechatpay-nonce'] as string || '';
    const serial = req.headers['wechatpay-serial'] as string || '';

    if (typeof (provider as any).verifyCallbackSignature === 'function' && (provider as any).isConfigured?.()) {
      const ok = (provider as any).verifyCallbackSignature(timestamp, nonce, rawBody, signature, serial);
      if (!ok) {
        res.status(401).json({ code: 'FAIL', message: '验签失败' });
        return;
      }
    }

    const callbackData = await provider.parseCallback(req.body, {
      'Wechatpay-Timestamp': timestamp,
      'Wechatpay-Nonce': nonce,
      'Wechatpay-Signature': signature,
      'Wechatpay-Serial': serial,
      'Wechatpay-Body': rawBody,
    });
    logger.info(`[Payment] 微信退款回调: order=${callbackData.orderId}, txn=${callbackData.transactionId}`);
    res.json({ code: 'SUCCESS', message: '成功' });
  } catch (err: any) {
    logger.error(`[Payment] 微信退款回调失败: ${err.message}`);
    res.status(500).json({ code: 'FAIL', message: err.message });
  }
});

/**
 * 支付宝退款回调
 * POST /payment/refund-callback/alipay
 */
router.post('/refund-callback/alipay', async (req, res) => {
  try {
    const provider = getPaymentProvider();
    const sign = req.body.sign || '';
    if (!provider.verifySignature(req.body, sign)) {
      res.status(401).json({ code: 401, message: '签名验证失败' });
      return;
    }
    const callbackData = await provider.parseCallback(req.body);
    logger.info(`[Payment] 支付宝退款回调: order=${callbackData.orderId}, txn=${callbackData.transactionId}`);
    res.json({ code: 'SUCCESS', message: '成功' });
  } catch (err: any) {
    logger.error(`[Payment] 支付宝退款回调失败: ${err.message}`);
    res.status(500).json({ code: 'FAIL', message: err.message });
  }
});

export default router;