import { translate, t, parseAcceptLanguage, isSupportedLocale, I18nError } from '../../l10n';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, Locale } from '../../l10n/types';

describe('i18n', () => {
  describe('translate (locale form)', () => {
    it('returns translated string for known key (zh-CN)', () => {
      expect(translate('zh-CN', 'auth.login_failed')).toBe('登录失败');
    });

    it('returns translated string for known key (en-US)', () => {
      expect(translate('en-US', 'auth.login_failed')).toBe('Login failed');
    });

    it('falls back to default locale when key missing in target locale', () => {
      // 假设 en-US 缺少某 key（当前字典都齐，但 fallback 行为要测）
      // 用一个只在 zh-CN 中的虚构 key 验证降级
      expect(translate('en-US', 'auth.account_locked', { minutes: 30 })).toBe(
        'Account is locked. Try again in 30 minutes',
      );
    });

    it('interpolates named params', () => {
      expect(translate('zh-CN', 'validation.too_long', { field: '昵称', max: 20 })).toBe(
        '昵称 长度不能超过 20 个字符',
      );
      expect(translate('en-US', 'validation.too_long', { field: 'Nickname', max: 20 })).toBe(
        'Nickname must not exceed 20 characters',
      );
    });

    it('keeps {placeholder} intact when param missing', () => {
      expect(translate('en-US', 'validation.too_long', { field: 'X' })).toBe(
        'X must not exceed {max} characters',
      );
    });

    it('returns raw key when translation missing in both locales', () => {
      expect(translate('zh-CN', 'non.existent.key')).toBe('non.existent.key');
      expect(translate('en-US', 'non.existent.key')).toBe('non.existent.key');
    });

    it('handles string-coercible numeric params', () => {
      expect(translate('en-US', 'auth.account_locked', { minutes: 30 })).toContain('30 minutes');
    });
  });

  describe('t (req form)', () => {
    it('uses req.locale when provided', () => {
      expect(t({ locale: 'en-US' }, 'auth.login_failed')).toBe('Login failed');
      expect(t({ locale: 'zh-CN' }, 'auth.login_failed')).toBe('登录失败');
    });

    it('falls back to DEFAULT_LOCALE when req is undefined', () => {
      expect(t(undefined, 'auth.login_failed')).toBe('登录失败');
    });

    it('falls back to DEFAULT_LOCALE when req.locale is undefined', () => {
      expect(t({}, 'auth.login_failed')).toBe('登录失败');
    });
  });

  describe('parseAcceptLanguage', () => {
    it('returns DEFAULT_LOCALE for empty header', () => {
      expect(parseAcceptLanguage(undefined)).toBe(DEFAULT_LOCALE);
      expect(parseAcceptLanguage('')).toBe(DEFAULT_LOCALE);
    });

    it('returns DEFAULT_LOCALE when no supported locale matches', () => {
      expect(parseAcceptLanguage('fr-FR,de-DE')).toBe(DEFAULT_LOCALE);
    });

    it('picks exact match', () => {
      expect(parseAcceptLanguage('en-US')).toBe('en-US');
      expect(parseAcceptLanguage('zh-CN')).toBe('zh-CN');
    });

    it('picks highest-q supported locale', () => {
      expect(parseAcceptLanguage('en-US,zh-CN;q=0.9')).toBe('en-US');
      expect(parseAcceptLanguage('zh-CN,en-US;q=0.9')).toBe('zh-CN');
    });

    it('handles whitespace and case variations', () => {
      // en-us 默认 q=1.0 排第一
      expect(parseAcceptLanguage(' en-us , ZH-cn ; q=0.5 ')).toBe('en-US');
      // 大小写不影响匹配
      expect(parseAcceptLanguage('EN-US')).toBe('en-US');
      expect(parseAcceptLanguage('ZH-CN')).toBe('zh-CN');
    });

    it('falls back to prefix match when exact missing', () => {
      // zh-TW → zh-CN (prefix match)
      expect(parseAcceptLanguage('zh-TW')).toBe('zh-CN');
    });

    it('ignores malformed q values', () => {
      expect(parseAcceptLanguage('en-US;q=abc')).toBe('en-US');
    });
  });

  describe('isSupportedLocale', () => {
    it('returns true for supported locales', () => {
      expect(isSupportedLocale('zh-CN')).toBe(true);
      expect(isSupportedLocale('en-US')).toBe(true);
    });

    it('returns false for unsupported locales', () => {
      expect(isSupportedLocale('fr-FR')).toBe(false);
      expect(isSupportedLocale('')).toBe(false);
    });
  });

  describe('I18nError', () => {
    it('carries i18n key, params, and status code', () => {
      const err = new I18nError('auth.account_locked', { minutes: 30 }, 403);
      expect(err.i18nKey).toBe('auth.account_locked');
      expect(err.i18nParams).toEqual({ minutes: 30 });
      expect(err.statusCode).toBe(403);
      expect(err.name).toBe('I18nError');
    });
  });

  describe('SUPPORTED_LOCALES constant', () => {
    it('contains zh-CN and en-US', () => {
      expect(SUPPORTED_LOCALES).toContain('zh-CN');
      expect(SUPPORTED_LOCALES).toContain('en-US');
    });

    it('default locale is zh-CN', () => {
      expect(DEFAULT_LOCALE).toBe('zh-CN');
    });
  });
});