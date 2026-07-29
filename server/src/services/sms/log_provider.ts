import { SmsProvider, SmsSendRequest, SmsSendResponse } from './types';

/**
 * 日志 SMS Provider — 开发模式默认
 * 不真实发送短信，只在控制台日志输出。
 */
export class LogSmsProvider implements SmsProvider {
  readonly name = 'log';

  async send(request: SmsSendRequest): Promise<SmsSendResponse> {
    const maskedPhone = request.phone.slice(0, 3) + '****' + request.phone.slice(-4);
    const templateName = (Object.entries(require('./types').SMS_TEMPLATES) as [string, { id: string }][])
      .find(([, v]) => v.id === request.templateId)?.[0] || 'unknown';

    console.log(`[SMS][${this.name}] To: ${maskedPhone}, Template: ${templateName}, Params:`, request.templateParams);

    return {
      success: true,
      messageId: `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    };
  }
}