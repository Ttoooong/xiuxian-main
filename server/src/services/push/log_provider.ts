import { PushProvider, PushSendRequest, PushSendResponse } from './types';

/**
 * Log Push Provider — 开发模式默认
 * 不真实推送，只在控制台日志输出。
 */
export class LogPushProvider implements PushProvider {
  readonly name = 'log';

  async send(request: PushSendRequest): Promise<PushSendResponse> {
    console.log(`[Push][log] To: ${request.deviceToken.slice(0, 10)}..., Title: ${request.title}, Body: ${request.body}`);
    return { success: true, messageId: `log_push_${Date.now()}` };
  }

  async sendSilent(deviceToken: string, data: Record<string, string>): Promise<PushSendResponse> {
    console.log(`[Push][log][silent] To: ${deviceToken.slice(0, 10)}..., Data:`, data);
    return { success: true, messageId: `log_silent_${Date.now()}` };
  }
}