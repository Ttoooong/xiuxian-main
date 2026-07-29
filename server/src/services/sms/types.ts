// SMS 提供商统一抽象层

export interface SmsSendRequest {
  phone: string;
  templateId: string;
  templateParams: Record<string, string>;
  countryCode?: string;
}

export interface SmsSendResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface SmsProvider {
  readonly name: string;
  send(request: SmsSendRequest): Promise<SmsSendResponse>;
}

// 短信模板管理
export const SMS_TEMPLATES: Record<string, { id: string; content: string }> = {
  verification: {
    id: 'SMS_VERIFICATION',
    content: '您的验证码是：{code}，5分钟内有效。如非本人操作请忽略。',
  },
  login_notify: {
    id: 'SMS_LOGIN_NOTIFY',
    content: '您的账号于{time}登录。如非本人操作，请立即修改密码。',
  },
  vip_expiry: {
    id: 'SMS_VIP_EXPIRY',
    content: '您的VIP将于{days}天后到期，请及时续费以继续享受会员权益。',
  },
  marketing: {
    id: 'SMS_MARKETING',
    content: '【修仙养生录】{message}',
  },
};