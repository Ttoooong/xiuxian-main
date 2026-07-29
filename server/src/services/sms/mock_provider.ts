import { SmsProvider, SmsSendRequest, SmsSendResponse } from './types';

/**
 * Mock SMS Provider — 沙箱模式使用
 * 可通过 GET /api/v1/dev/sms/recent 查看已发送的验证码。
 */
const recentMessages: Array<{ phone: string; code: string; templateId: string; timestamp: Date }> = [];

export class MockSmsProvider implements SmsProvider {
  readonly name = 'mock';

  async send(request: SmsSendRequest): Promise<SmsSendResponse> {
    const code = request.templateParams?.code || '000000';
    recentMessages.push({
      phone: request.phone,
      code,
      templateId: request.templateId,
      timestamp: new Date(),
    });

    // 只保留最近 100 条
    if (recentMessages.length > 100) {
      recentMessages.shift();
    }

    return {
      success: true,
      messageId: `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    };
  }

  static getRecentMessages(): Array<{ phone: string; code: string; timestamp: Date }> {
    return [...recentMessages];
  }
}