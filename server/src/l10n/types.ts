/**
 * 后端 i18n 类型定义
 */

export type Locale = 'zh-CN' | 'en-US';

export const SUPPORTED_LOCALES: Locale[] = ['zh-CN', 'en-US'];

export const DEFAULT_LOCALE: Locale = 'zh-CN';

/**
 * 大小写不敏感的 locale 比较（Accept-Language RFC 7231）
 */
export function normalizeLocale(locale: string): string {
  return locale.toLowerCase();
}

/**
 * 嵌套字典类型 — 任意层级的 key → string
 */
export type TranslationDict = {
  readonly [key: string]: string | TranslationDict | { _meta?: unknown };
};

/**
 * 插值参数 — 用于消息模板中的 `{name}` 占位
 */
export type InterpolationParams = Record<string, string | number>;