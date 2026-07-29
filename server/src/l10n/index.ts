/**
 * 后端 i18n 工具
 *
 * ## 设计原则
 *
 * 1. **字典驱动**：翻译放在 `locales/<locale>.json`，不写代码常量。
 * 2. **嵌套 key**：用 `.` 分隔，如 `auth.login_failed`、`validation.too_short`。
 * 3. **插值**：`{name}` 占位用 `params.name` 替换；缺失则保留原 key。
 * 4. **降级链**：`requested locale → DEFAULT_LOCALE (zh-CN) → key 原文`。
 *    保证任何情况下 UI 字符串都不为空。
 * 5. **不抛错**：i18n 自身绝不抛异常；查询失败时返回原始 key（便于发现缺翻译）。
 *
 * ## 使用方式
 *
 * ```ts
 * import { t } from '../l10n';
 *
 * throw new ValidationError(t(req, 'validation.required', { field: '手机号' }));
 * ```
 */

import {
  DEFAULT_LOCALE,
  InterpolationParams,
  Locale,
  SUPPORTED_LOCALES,
  TranslationDict,
  normalizeLocale,
} from './types';

import zhCN from './locales/zh-CN.json';
import enUS from './locales/en-US.json';

const dictionaries: Record<Locale, TranslationDict> = {
  'zh-CN': zhCN as TranslationDict,
  'en-US': enUS as TranslationDict,
};

/**
 * 解析嵌套 key — 如 `auth.login_failed` → dictionaries.auth.login_failed
 */
function lookup(dict: TranslationDict, key: string): string | undefined {
  const parts = key.split('.');
  let cursor: string | TranslationDict | unknown = dict;
  for (const part of parts) {
    if (typeof cursor !== 'object' || cursor === null) return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return typeof cursor === 'string' ? cursor : undefined;
}

/**
 * 字符串插值 — `{name}` → params.name
 */
function interpolate(template: string, params?: InterpolationParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    const value = params[key];
    return value === undefined || value === null ? match : String(value);
  });
}

/**
 * 校验 locale 是否在支持列表中（大小写不敏感）
 */
export function isSupportedLocale(locale: string): locale is Locale {
  const normalized = normalizeLocale(locale);
  return (SUPPORTED_LOCALES as string[]).some(s => normalizeLocale(s) === normalized);
}

/**
 * 在支持列表中查找匹配的 locale（大小写不敏感），找不到则降级到前缀匹配
 */
function findSupported(tag: string): Locale | undefined {
  const normalized = normalizeLocale(tag);
  for (const supported of SUPPORTED_LOCALES) {
    if (normalizeLocale(supported) === normalized) return supported;
  }
  // 前缀匹配：如 `en` 或 `EN` → `en-US`
  const prefix = normalized.split('-')[0];
  for (const supported of SUPPORTED_LOCALES) {
    if (normalizeLocale(supported).startsWith(prefix)) return supported;
  }
  return undefined;
}

/**
 * 解析 Accept-Language header，按 q 值降序选择第一个支持的 locale
 *
 * 例：`en-US,en;q=0.9,zh;q=0.8` → ['en-US', 'en', 'zh-CN', 'zh', 'en-US']
 * 返回 `en-US`（精确匹配优先）
 *
 * 大小写不敏感：`en-us`、`EN-US`、`zh-cn` 均能匹配。
 */
export function parseAcceptLanguage(header: string | undefined): Locale {
  if (!header) return DEFAULT_LOCALE;
  const candidates = header
    .split(',')
    .map(part => {
      const [tag, ...params] = part.trim().split(';');
      const qParam = params.find(p => p.trim().startsWith('q='));
      const q = qParam ? parseFloat(qParam.split('=')[1]) : 1.0;
      return { tag: tag.trim(), q: Number.isFinite(q) ? q : 0 };
    })
    .sort((a, b) => b.q - a.q);

  for (const { tag } of candidates) {
    const match = findSupported(tag);
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}

/**
 * 从 request 对象提取 locale（由 i18n middleware 挂载到 req.locale）
 */
function getLocale(req: { locale?: Locale } | undefined): Locale {
  return req?.locale ?? DEFAULT_LOCALE;
}

/**
 * 翻译函数（req 形式）— 从 req.locale 取 locale
 *
 * @param req Express request 对象（必须有 .locale 字段，由 middleware 注入）
 * @param key 嵌套 key，如 `auth.login_failed`
 * @param params 插值参数
 */
export function t(
  req: { locale?: Locale } | undefined,
  key: string,
  params?: InterpolationParams,
): string {
  return translate(getLocale(req), key, params);
}

/**
 * 翻译函数（locale 形式）— 直接传 locale
 */
export function translate(
  locale: Locale,
  key: string,
  params?: InterpolationParams,
): string {
  const dict = dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
  let message = lookup(dict, key);

  // 降级到默认 locale
  if (message === undefined && locale !== DEFAULT_LOCALE) {
    message = lookup(dictionaries[DEFAULT_LOCALE], key);
  }

  // 都没有 → 返回原 key（不抛错），便于发现缺翻译
  if (message === undefined) {
    if (process.env.NODE_ENV !== 'production') {
      // dev 警告但不抛
      // eslint-disable-next-line no-console
      console.warn(`[i18n] Missing translation: locale=${locale} key=${key}`);
    }
    return key;
  }

  return interpolate(message, params);
}

/**
 * 给 Error 对象附加 i18n key — 错误处理中间件在响应时用 req.locale 翻译
 *
 * ```ts
 * throw new I18nError('auth.account_locked', { minutes: 30 }, 403);
 * ```
 */
export class I18nError extends Error {
  public readonly i18nKey: string;
  public readonly i18nParams?: InterpolationParams;
  public readonly statusCode: number;

  constructor(
    i18nKey: string,
    i18nParams: InterpolationParams | undefined,
    statusCode: number,
  ) {
    super(i18nKey); // placeholder; will be replaced at serialization
    this.i18nKey = i18nKey;
    this.i18nParams = i18nParams;
    this.statusCode = statusCode;
    this.name = 'I18nError';
  }
}

/**
 * Express Request 扩展 — middleware 挂载 locale
 */
declare global {
  namespace Express {
    interface Request {
      locale?: Locale;
    }
  }
}