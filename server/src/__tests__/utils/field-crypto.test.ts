// 敏感字段加密工具单元测试（T1.3）
// 依赖：setup.ts 已设置 FIELD_ENCRYPTION_KEY（config 单例加载时读取）。

import { encrypt, decrypt, blindIndex, isEncrypted, isEncryptionEnabled } from '../../utils/field-crypto';

describe('field-crypto（敏感字段加密）', () => {
  it('已配置密钥时应启用加密', () => {
    expect(isEncryptionEnabled()).toBe(true);
  });

  it('encrypt/decrypt 应能往返还原明文', () => {
    const plain = '13800138000';
    const enc = encrypt(plain);
    expect(enc).not.toBe(plain);
    expect(isEncrypted(enc)).toBe(true);
    expect(decrypt(enc)).toBe(plain);
  });

  it('相同明文两次加密的密文不同（随机 IV）', () => {
    const a = encrypt('user@example.com');
    const b = encrypt('user@example.com');
    expect(a).not.toBe(b);
    expect(decrypt(a)).toBe('user@example.com');
    expect(decrypt(b)).toBe('user@example.com');
  });

  it('encrypt 对 null/空值应原样返回', () => {
    expect(encrypt(null)).toBeNull();
    expect(encrypt('')).toBe('');
    expect(encrypt(undefined)).toBeNull();
  });

  it('decrypt 对明文（非密文）应原样返回，实现平滑迁移', () => {
    expect(decrypt('13800138000')).toBe('13800138000');
  });

  it('encrypt 对已加密值应幂等（不二次加密）', () => {
    const enc = encrypt('13800138000');
    expect(encrypt(enc)).toBe(enc);
  });

  it('blindIndex 应确定性且与明文不同', () => {
    const h1 = blindIndex('13800138000');
    const h2 = blindIndex('13800138000');
    expect(h1).toBe(h2);
    expect(h1).not.toBe('13800138000');
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('blindIndex 对邮箱应大小写不敏感（归一化）', () => {
    expect(blindIndex('User@Example.com')).toBe(blindIndex('user@example.com'));
  });

  it('不同明文的 blindIndex 不同', () => {
    expect(blindIndex('13800138000')).not.toBe(blindIndex('13800138001'));
  });

  it('篡改密文应导致解密失败返回 null（GCM 认证）', () => {
    const enc = encrypt('secret')!;
    // 破坏密文最后一个字符
    const tampered = enc.slice(0, -1) + (enc.endsWith('A') ? 'B' : 'A');
    expect(decrypt(tampered)).toBeNull();
  });
});
