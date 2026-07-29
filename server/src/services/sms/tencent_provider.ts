import crypto from 'crypto';
import axios from 'axios';
import { SmsProvider, SmsSendRequest, SmsSendResponse } from './types';
import { config } from '../../config';
import { logger } from '../../utils/logger';

/**
 * 腾讯云短信 — 真接入实现
 *
 * 文档：https://cloud.tencent.com/document/api/382/55981
 *
 * 签名算法：TC3-HMAC-SHA256
 * Endpoint: sms.tencentcloudapi.com
 *
 * 降级：未配置 TENCENT_SECRET_ID/SECRET 时返回 success=false。
 */
export class TencentSmsProvider implements SmsProvider {
  readonly name = 'tencent';

  private secretId: string;
  private secretKey: string;
  private sdkAppId: string;
  private signName: string;
  private region: string;
  private endpoint: string;
  private service: string;
  private version: string;
  private action: string;

  constructor() {
    this.secretId = config.sms.tencent.secretId;
    this.secretKey = config.sms.tencent.secretKey;
    this.sdkAppId = config.sms.tencent.sdkAppId;
    this.signName = config.sms.tencent.signName;
    this.region = config.sms.tencent.region;
    this.endpoint = 'sms.tencentcloudapi.com';
    this.service = 'sms';
    this.version = '2021-01-11';
    this.action = 'SendSms';
  }

  isConfigured(): boolean {
    return !!(this.secretId && this.secretKey && this.sdkAppId);
  }

  /**
   * TC3-HMAC-SHA256 签名
   *
   * 步骤：
   * 1. CanonicalRequest = HTTPRequestMethod + '\n' + CanonicalURI + '\n' + CanonicalQueryString + '\n' + CanonicalHeaders + '\n' + SignedHeaders + '\n' + HashedRequestPayload
   * 2. StringToSign = 'TC3-HMAC-SHA256' + '\n' + RequestTimestamp + '\n' + CredentialScope + '\n' + HashedCanonicalRequest
   * 3. SecretDate = HMAC-SHA256('TC3' + secretKey, Date)
   * 4. SecretService = HMAC-SHA256(SecretDate, Service)
   * 5. SecretSigning = HMAC-SHA256(SecretService, 'tc3_request')
   * 6. Signature = HMAC-SHA256(SecretSigning, StringToSign) → hex
   */
  private sign(payload: string, timestamp: number): { authorization: string; timestampStr: string } {
    const date = new Date(timestamp * 1000).toISOString().split('T')[0];
    const credentialScope = `${date}/${this.service}/tc3_request`;

    // 1. Canonical Request
    const httpRequestMethod = 'POST';
    const canonicalUri = '/';
    const canonicalQueryString = '';
    const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${this.endpoint}\n`;
    const signedHeaders = 'content-type;host';
    const hashedRequestPayload = crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
    const canonicalRequest = [httpRequestMethod, canonicalUri, canonicalQueryString, canonicalHeaders, signedHeaders, hashedRequestPayload].join('\n');

    // 2. String to Sign
    const hashedCanonicalRequest = crypto.createHash('sha256').update(canonicalRequest, 'utf8').digest('hex');
    const stringToSign = ['TC3-HMAC-SHA256', timestamp.toString(), credentialScope, hashedCanonicalRequest].join('\n');

    // 3-5. 派生签名密钥
    const secretDate = crypto.createHmac('sha256', 'TC3' + this.secretKey).update(date).digest();
    const secretService = crypto.createHmac('sha256', secretDate).update(this.service).digest();
    const secretSigning = crypto.createHmac('sha256', secretService).update('tc3_request').digest();

    // 6. 最终签名
    const signature = crypto.createHmac('sha256', secretSigning).update(stringToSign).digest('hex');

    const authorization = `TC3-HMAC-SHA256 Credential=${this.secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
    return { authorization, timestampStr: timestamp.toString() };
  }

  async send(request: SmsSendRequest): Promise<SmsSendResponse> {
    if (!this.isConfigured()) {
      return {
        success: false,
        error: '腾讯云短信未配置（请设置 TENCENT_SECRET_ID / TENCENT_SECRET_KEY / SMS_SDK_APP_ID）',
      };
    }

    const templateParams = Object.values(request.templateParams);
    const payload = JSON.stringify({
      PhoneNumberSet: [`+86${request.phone}`],
      SmsSdkAppId: this.sdkAppId,
      SignName: this.signName,
      TemplateId: request.templateId,
      TemplateParamSet: templateParams,
    });

    const timestamp = Math.floor(Date.now() / 1000);
    const { authorization, timestampStr } = this.sign(payload, timestamp);

    try {
      const res = await axios.post(
        `https://${this.endpoint}`,
        payload,
        {
          headers: {
            'Authorization': authorization,
            'Content-Type': 'application/json; charset=utf-8',
            'Host': this.endpoint,
            'X-TC-Action': this.action,
            'X-TC-Timestamp': timestampStr,
            'X-TC-Version': this.version,
            'X-TC-Region': this.region,
          },
          timeout: 10000,
        }
      );

      const data = res.data as { Response?: { SendStatusSet?: Array<{ Code: string; Message: string; SerialNo: string }> } };
      const status = data.Response?.SendStatusSet?.[0];
      if (status?.Code === 'Ok') {
        return { success: true, messageId: status.SerialNo || `tx_${Date.now()}` };
      }
      const msg = status?.Message || JSON.stringify(data.Response);
      logger.error(`[TencentSms] send failed: ${msg}`);
      return { success: false, error: msg };
    } catch (err: any) {
      const msg = err.response?.data?.Response?.Error?.Message || err.message;
      logger.error(`[TencentSms] send error: ${msg}`);
      return { success: false, error: msg };
    }
  }
}