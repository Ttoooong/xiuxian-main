import crypto from 'crypto';
import axios from 'axios';
import { SmsProvider, SmsSendRequest, SmsSendResponse } from './types';
import { config } from '../../config';
import { logger } from '../../utils/logger';

/**
 * 阿里云短信（dysmsapi）— 真接入实现
 *
 * 文档：https://help.aliyun.com/document_detail/101414.html
 *
 * 接口：dysmsapi.aliyuncs.com/?Action=SendSms&...
 * 签名：阿里云 v2 签名（HMAC-SHA1 + base64）
 *
 * 降级：未配置 ALIYUN_ACCESS_KEY_ID/SECRET 时返回 success=false（不静默成功）。
 */
export class AliyunSmsProvider implements SmsProvider {
  readonly name = 'aliyun';

  private accessKeyId: string;
  private accessKeySecret: string;
  private signName: string;
  private endpoint: string;

  constructor() {
    this.accessKeyId = config.sms.aliyun.accessKeyId;
    this.accessKeySecret = config.sms.aliyun.accessKeySecret;
    this.signName = config.sms.aliyun.signName;
    this.endpoint = config.sms.aliyun.endpoint;
  }

  /** 是否已配置 */
  isConfigured(): boolean {
    return !!(this.accessKeyId && this.accessKeySecret);
  }

  /**
   * 阿里云 OpenAPI v2 签名（HMAC-SHA1）
   *
   * 签名步骤：
   * 1. 构造规范化查询字符串（按参数名字典序 + URL encode）
   * 2. 拼成 StringToSign = `${method}&${encodeURIComponent('/')}?${encodeURIComponent(sortedQuery)}`
   * 3. signature = base64(HMAC-SHA1(StringToSign, accessKeySecret + '&'))
   */
  private sign(method: string, params: Record<string, string>): string {
    const sortedKeys = Object.keys(params).sort();
    const canonicalizedQueryString = sortedKeys
      .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
      .join('&');

    const stringToSign = `${method}&${encodeURIComponent('/')}&${encodeURIComponent(canonicalizedQueryString)}`;
    const signature = crypto
      .createHmac('sha1', this.accessKeySecret + '&')
      .update(stringToSign, 'utf8')
      .digest('base64');
    return signature;
  }

  async send(request: SmsSendRequest): Promise<SmsSendResponse> {
    if (!this.isConfigured()) {
      return {
        success: false,
        error: '阿里云短信未配置（请设置 ALIYUN_ACCESS_KEY_ID / ALIYUN_ACCESS_KEY_SECRET）',
      };
    }

    const params: Record<string, string> = {
      AccessKeyId: this.accessKeyId,
      Action: 'SendSms',
      Format: 'JSON',
      PhoneNumbers: request.phone,
      RegionId: 'cn-hangzhou',
      SignName: this.signName,
      SignatureMethod: 'HMAC-SHA1',
      SignatureNonce: crypto.randomBytes(16).toString('hex'),
      SignatureVersion: '1.0',
      TemplateCode: request.templateId,
      TemplateParam: JSON.stringify(request.templateParams),
      Timestamp: new Date().toISOString().replace(/\.\d{3}/, ''), // 阿里云要求无毫秒
      Version: '2017-05-25',
    };
    params.Signature = this.sign('GET', params);

    try {
      const url = `https://${this.endpoint}/?${new URLSearchParams(params).toString()}`;
      const res = await axios.get(url, { timeout: 10000 });
      const data = res.data as { Code?: string; Message?: string; RequestId?: string; BizId?: string };

      if (data.Code === 'OK') {
        return { success: true, messageId: data.BizId || `aliyun_${Date.now()}` };
      }
      // 阿里云错误码：isv.BUSINESS_LIMIT_CONTROL / isv.MOBILE_NUMBER_ILLEGAL / etc.
      logger.error(`[AliyunSms] send failed: code=${data.Code} message=${data.Message}`);
      return { success: false, error: `${data.Code}: ${data.Message}` };
    } catch (err: any) {
      const msg = err.response?.data?.Message || err.message;
      logger.error(`[AliyunSms] send error: ${msg}`);
      return { success: false, error: msg };
    }
  }
}