import db from '../models/database';
import { tokenBlacklistRepository } from '../models/token-blacklist.repository';
import { getSmsProvider } from './sms';
import { MockSmsProvider } from './sms/mock_provider';
import { SMS_TEMPLATES } from './sms/types';
import { auditService } from './audit.service';
import { blindIndex } from '../utils/field-crypto';

// 验证码内存存储（生产环境应使用 Redis）
const codeStore = new Map<string, { code: string; expiresAt: number; attempts: number }>();

// 配置
const CODE_LENGTH = 6;
const CODE_EXPIRE_MS = 5 * 60 * 1000; // 5分钟
const MAX_ATTEMPTS = 6;               // 6次（从5次改到6次，配合计划文档T1.9）
const RESEND_COOLDOWN_MS = 60 * 1000; // 1分钟
const DAILY_LIMIT = 10;               // 每天最多发送10条
const HOURLY_LIMIT = 5;               // 每小时最多5条

// 频率限制计数（生产环境应使用 Redis counter）
const rateLimitStore = new Map<string, { count: number; windowStart: number }>();

// 定期清理过期验证码（每5分钟）
setInterval(() => {
  const now = Date.now();
  for (const [phone, entry] of codeStore) {
    if (now > entry.expiresAt) {
      codeStore.delete(phone);
    }
  }
  // 清理过期的频率限制记录
  for (const [key, entry] of rateLimitStore) {
    if (now - entry.windowStart > 3600000) {
      rateLimitStore.delete(key);
    }
  }
}, 5 * 60 * 1000);

export class SmsService {
  /**
   * 发送验证码
   */
  static async sendCode(phone: string): Promise<{ success: boolean; message: string }> {
    // 验证手机号格式
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      return { success: false, message: '手机号格式不正确' };
    }

    // 检查手机号是否已注册
    const user = await db.get('SELECT id FROM users WHERE phone_hash = ?', [blindIndex(phone)]);
    if (!user) {
      // 安全考虑：不暴露手机号是否注册，仍返回成功
      return { success: true, message: '验证码已发送' };
    }

    // 频率限制检查
    const rateCheck = SmsService.checkRateLimit(phone);
    if (!rateCheck.allowed) {
      return { success: false, message: rateCheck.message };
    }

    // 检查冷却时间
    const existing = codeStore.get(phone);
    if (existing && Date.now() - (existing.expiresAt - CODE_EXPIRE_MS) < RESEND_COOLDOWN_MS) {
      return { success: false, message: '请稍后再试' };
    }

    // 生成验证码
    const code = SmsService.generateCode();

    // 存储验证码
    codeStore.set(phone, {
      code,
      expiresAt: Date.now() + CODE_EXPIRE_MS,
      attempts: 0,
    });

    // 通过 SMS Provider 发送
    const provider = getSmsProvider();
    const result = await provider.send({
      phone,
      templateId: SMS_TEMPLATES.verification.id,
      templateParams: { code },
    });

    // 记录短信日志
    await SmsService.logSmsSend(phone, SMS_TEMPLATES.verification.id, provider.name, result.success, result.error);

    if (!result.success) {
      // 短信发送失败时尝试语音验证码降级（TODO: 接入语音验证码）
      console.warn(`[SMS] 短信发送失败，语音降级未实现: ${phone}`);
      return { success: false, message: '短信发送失败，请重试' };
    }

    return { success: true, message: '验证码已发送' };
  }

  /**
   * 发送通知短信
   */
  static async sendNotification(phone: string, templateId: string, params: Record<string, string>): Promise<boolean> {
    const provider = getSmsProvider();
    const result = await provider.send({ phone, templateId, templateParams: params });

    await SmsService.logSmsSend(phone, templateId, provider.name, result.success, result.error);
    return result.success;
  }

  /**
   * 验证码校验 + 重置密码
   */
  static async verifyAndResetPassword(
    phone: string,
    code: string,
    newPassword: string,
  ): Promise<{ success: boolean; message: string }> {
    // 验证手机号格式
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      return { success: false, message: '手机号格式不正确' };
    }

    // 验证密码
    if (!newPassword || newPassword.length < 8) {
      return { success: false, message: '新密码至少8位' };
    }

    // 查找验证码
    const stored = codeStore.get(phone);
    if (!stored) {
      return { success: false, message: '请先获取验证码' };
    }

    // 检查是否过期
    if (Date.now() > stored.expiresAt) {
      codeStore.delete(phone);
      return { success: false, message: '验证码已过期，请重新获取' };
    }

    // 检查尝试次数
    if (stored.attempts >= MAX_ATTEMPTS) {
      codeStore.delete(phone);
      return { success: false, message: '验证码错误次数过多，请重新获取' };
    }

    // 验证码校验（常量时间比较，防止时序攻击）
    const crypto = require('crypto');
    const storedBuf = Buffer.from(stored.code);
    const inputBuf = Buffer.from(code);
    if (storedBuf.length !== inputBuf.length || !crypto.timingSafeEqual(storedBuf, inputBuf)) {
      stored.attempts++;
      return { success: false, message: '验证码错误' };
    }

    // 验证码正确，查找用户
    const user = (await db.get('SELECT id FROM users WHERE phone_hash = ?', [blindIndex(phone)])) as { id: string } | null;
    if (!user) {
      codeStore.delete(phone);
      return { success: false, message: '该手机号未注册' };
    }

    // 重置密码
    const bcrypt = require('bcrypt');
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await db.run('UPDATE users SET password_hash = ? WHERE phone_hash = ?', [passwordHash, blindIndex(phone)]);

    // 废除该用户所有已有 token
    await tokenBlacklistRepository.revokeUserTokens(user.id);

    // 记录审计日志
    await auditService.log({
      userId: user.id,
      action: 'password.change',
      detail: '短信验证码重置密码',
    });

    // 清除验证码
    codeStore.delete(phone);

    console.log(`[SMS] 用户 ${phone} 密码已重置`);

    return { success: true, message: '密码重置成功' };
  }

  // 仅校验验证码（不重置密码，用于登录等场景）
  static async verifyCode(phone: string, code: string): Promise<{ success: boolean; message: string; userId?: string }> {
    const stored = codeStore.get(phone);
    if (!stored) {
      return { success: false, message: '请先获取验证码' };
    }

    if (Date.now() > stored.expiresAt) {
      codeStore.delete(phone);
      return { success: false, message: '验证码已过期' };
    }

    if (stored.attempts >= MAX_ATTEMPTS) {
      codeStore.delete(phone);
      return { success: false, message: '验证码错误次数过多' };
    }

    const crypto = require('crypto');
    const storedBuf = Buffer.from(stored.code);
    const inputBuf = Buffer.from(code);
    if (storedBuf.length !== inputBuf.length || !crypto.timingSafeEqual(storedBuf, inputBuf)) {
      stored.attempts++;
      return { success: false, message: '验证码错误' };
    }

    codeStore.delete(phone);

    const user = (await db.get('SELECT id FROM users WHERE phone_hash = ?', [blindIndex(phone)])) as { id: string } | null;
    return { success: true, message: '验证通过', userId: user?.id };
  }

  /**
   * 获取 Mock 模式下的最近验证码（仅 dev）
   */
  static getMockRecentCodes(): Array<{ phone: string; code: string; timestamp: Date }> {
    return MockSmsProvider.getRecentMessages();
  }

  // 频率限制检查
  private static checkRateLimit(phone: string): { allowed: boolean; message: string } {
    const now = Date.now();

    // 每天限制
    const dailyKey = `daily:${phone}`;
    const dailyEntry = rateLimitStore.get(dailyKey);
    if (dailyEntry && now - dailyEntry.windowStart < 86400000) {
      if (dailyEntry.count >= DAILY_LIMIT) {
        return { allowed: false, message: '今日短信发送已达上限' };
      }
    } else {
      rateLimitStore.set(dailyKey, { count: 1, windowStart: now });
    }

    // 每小时限制
    const hourlyKey = `hourly:${phone}`;
    const hourlyEntry = rateLimitStore.get(hourlyKey);
    if (hourlyEntry && now - hourlyEntry.windowStart < 3600000) {
      if (hourlyEntry.count >= HOURLY_LIMIT) {
        return { allowed: false, message: '短信发送过于频繁，请稍后再试' };
      }
      hourlyEntry.count++;
    } else {
      rateLimitStore.set(hourlyKey, { count: 1, windowStart: now });
    }

    return { allowed: true, message: '' };
  }

  // 记录短信日志
  private static async logSmsSend(phone: string, templateId: string, provider: string, success: boolean, error?: string): Promise<void> {
    try {
      const maskedPhone = phone.slice(0, 3) + '****' + phone.slice(-4);
      await db.run(
        `INSERT INTO sms_logs (phone, template_id, provider, status, error_msg, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [maskedPhone, templateId, provider, success ? 'success' : 'failed', error || null, new Date().toISOString()]
      );
    } catch {
      // 日志不能阻塞主流程
    }
  }

  /**
   * 生成数字验证码（密码学安全）
   */
  private static generateCode(): string {
    const crypto = require('crypto');
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
      code += crypto.randomInt(10).toString();
    }
    return code;
  }
}

export const smsService = new SmsService();