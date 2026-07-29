// 推送通知统一抽象层

export interface PushSendRequest {
  deviceToken: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  category?: PushCategory;
  priority?: PushPriority;
  badge?: number;
  sound?: string;
}

export interface PushSendResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

export type PushCategory = 'notification' | 'marketing' | 'system';
export type PushPriority = 'high' | 'normal';

export interface PushProvider {
  readonly name: string;
  send(request: PushSendRequest): Promise<PushSendResponse>;
  /** 静默推送：仅传 data，不弹通知 */
  sendSilent(deviceToken: string, data: Record<string, string>): Promise<PushSendResponse>;
}

export interface DeviceTokenRecord {
  id: string;
  userId: string;
  platform: 'ios' | 'android' | 'web';
  deviceToken: string;
  isActive: boolean;
  pushEnabled: boolean;
}