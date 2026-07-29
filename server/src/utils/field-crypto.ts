import crypto from 'crypto';
import { config } from '../config';
import { logger } from './logger';

/**
 * 敏感字段加密工具（T1.3）
 *
 * 方案：
 * - 机密性：AES-256-GCM 加密（每条独立随机 IV + 认证标签），密文格式
 *     `gcm:v1:<iv_b64>:<tag_b64>:<ciphertext_b64>`
 * - 可检索：手机号/邮箱等需要按值查询的字段，另存一列"盲索引"（blind index）——
 *     HMAC-SHA256(key, normalizedValue) 的 hex，确定性、可建唯一索引，但不可逆推明文。
 *
 * 密钥：FIELD_ENCRYPTION_KEY（base64 编码的 32 字节）。
 * 未配置密钥时：encrypt/decrypt 原样返回明文（开发降级），blindIndex 返回明文归一化值，
 * 以便本地开发和迁移前的存量数据仍可读写。生产环境应始终配置密钥。
 */

const ENC_PREFIX = 'gcm:v1:';

let cachedKey: Buffer | null = null;
let keyResolved = false;

function getKey(): Buffer | null {
  if (keyResolved) return cachedKey;
  keyResolved = true;
  const raw = config.security.fieldEncryptionKey;
  if (!raw) {
    if (config.nodeEnv === 'production') {
      logger.warn('[FieldCrypto] FIELD_ENCRYPTION_KEY 未配置，敏感字段将以明文存储（生产环境不安全）');
    }
    cachedKey = null;
    return null;
  }
  const buf = Buffer.from(raw, 'base64');
  if (buf.length !== 32) {
    throw new Error(`FIELD_ENCRYPTION_KEY 必须是 base64 编码的 32 字节，实际 ${buf.length} 字节`);
  }
  cachedKey = buf;
  return cachedKey;
}

export function isEncryptionEnabled(): boolean {
  return getKey() !== null;
}

/** 判断某字符串是否已是本工具产出的密文 */
export function isEncrypted(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(ENC_PREFIX);
}

/** 加密（明文 → 密文字符串）；空值与已加密值原样返回 */
export function encrypt(plaintext: string | null | undefined): string | null {
  if (plaintext === null || plaintext === undefined || plaintext === '') return plaintext ?? null;
  if (isEncrypted(plaintext)) return plaintext;
  const key = getKey();
  if (!key) return plaintext; // 降级：明文

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
}

/** 解密（密文字符串 → 明文）；非密文（明文/空值）原样返回 */
export function decrypt(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return value ?? null;
  if (!isEncrypted(value)) return value; // 明文（未加密或降级写入）
  const key = getKey();
  if (!key) {
    logger.error('[FieldCrypto] 收到密文但未配置密钥，无法解密');
    return null;
  }
  try {
    const body = value.slice(ENC_PREFIX.length);
    const [ivB64, tagB64, ctB64] = body.split(':');
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const ct = Buffer.from(ctB64, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
  } catch (err: any) {
    logger.error(`[FieldCrypto] 解密失败: ${err.message}`);
    return null;
  }
}

/**
 * 盲索引：确定性 HMAC，用于按值等值查询（如手机号登录）。
 * 归一化：去空白 + 转小写（邮箱），手机号仅去空白。
 */
export function blindIndex(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return null;
  const normalized = value.trim().toLowerCase();
  const key = getKey();
  if (!key) {
    // 降级：返回归一化明文（仍可作为唯一键使用，但无隐私保护）
    return normalized;
  }
  return crypto.createHmac('sha256', key).update(`blind-index:${normalized}`, 'utf8').digest('hex');
}
