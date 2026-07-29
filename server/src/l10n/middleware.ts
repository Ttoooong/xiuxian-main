/**
 * 后端 i18n middleware
 *
 * 解析 `Accept-Language` header，把 locale 挂到 `req.locale`。
 * 让 controller / service 通过 `t(req, 'auth.login_failed')` 取本地化字符串。
 *
 * ## 挂载位置
 *
 * 必须在所有路由之前；建议在 `app.ts` 中 `app.use(i18nMiddleware)`，
 * 位于 `requestId` / `performance` 之后、业务路由之前。
 */

import { Request, Response, NextFunction } from 'express';
import { parseAcceptLanguage } from './index';

export function i18nMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const header = req.headers['accept-language'];
  const headerValue = Array.isArray(header) ? header.join(',') : header;
  req.locale = parseAcceptLanguage(headerValue);
  next();
}