import db from '../models/database';
import { tokenBlacklistRepository } from '../models/token-blacklist.repository';

// 验证码存储（生产环境应使用 Redis）
const codeStore = new Map<string, { code: string; expiresAt: number; attempts: number }>();

// 配置
const CODE_LENGTH = 6;
const CODE_EXPIRE_MS = 5 * 60 * 1000; // 5分钟
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60 * 1000; // 1分钟

// 定期清理过期验证码（每5分钟）
setInterval(() => {
  const now = Date.now();
  for (const [phone, entry] of codeStore) {
    if (now > entry.expiresAt) {
      codeStore.delete(phone);
    }
  }
}, 5 * 60 * 1000);

export class SmsService {
  /**
   * 发送验证码
   * 生产环境接入真实 SMS 服务商（阿里云/腾讯云短信）
   */
  static async sendCode(phone: string): Promise<{ success: boolean; message: string }> {
    // 验证手机号格式
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      return { success: false, message: '手机号格式不正确' };
    }

    // 检查手机号是否已注册
    const user = db.get('SELECT id FROM users WHERE phone = ?', [phone]);
    if (!user) {
      // 安全考虑：不暴露手机号是否注册，仍返回成功
      return { success: true, message: '验证码已发送' };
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

    // TODO: 接入真实 SMS 服务商发送验证码
    // 生产环境示例（阿里云短信）：
    // await aliyunSms.send(phone, 'SMS_TEMPLATE_ID', { code });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[SMS] 验证码已发送到 ${phone}: ${code}`);
    }

    return { success: true, message: '验证码已发送' };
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
    if (!newPassword || newPassword.length < 6) {
      return { success: false, message: '新密码至少6位' };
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
    const user = db.get('SELECT id FROM users WHERE phone = ?', [phone]);
    if (!user) {
      codeStore.delete(phone);
      return { success: false, message: '该手机号未注册' };
    }

    // 重置密码
    const bcrypt = require('bcrypt');
    const passwordHash = await bcrypt.hash(newPassword, 10);
    db.run('UPDATE users SET password_hash = ? WHERE phone = ?', [passwordHash, phone]);

    // 废除该用户所有已有 token
    tokenBlacklistRepository.revokeUserTokens(user.id);

    // 清除验证码
    codeStore.delete(phone);

    console.log(`[SMS] 用户 ${phone} 密码已重置`);

    return { success: true, message: '密码重置成功' };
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
