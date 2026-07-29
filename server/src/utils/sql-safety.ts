// SQL 安全工具（T1.8）
// 提供 identifier 白名单校验与 SQL 注入扫描辅助函数。

/**
 * 校验字符串是否为合法的 SQL 标识符（表名 / 列名 / 索引名）。
 * 规则：仅允许 [a-zA-Z_][a-zA-Z0-9_]*，长度 ≤ 64。
 * 任何包含非 ASCII、空格、特殊符号（`, ; - ' " * / \ 等）的字符串一律拒绝。
 *
 * 适用场景：动态拼接到 DDL/DML 语句中的标识符，例如：
 *   - `DELETE FROM ${table} WHERE ...`
 *   - `ALTER TABLE users DROP INDEX ${idx}`
 *
 * 不适用：参数值（应使用 `?` 占位符 + 参数数组）。
 */
const IDENTIFIER_REGEX = /^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/;

export function isSafeIdentifier(name: unknown): name is string {
  return typeof name === 'string' && IDENTIFIER_REGEX.test(name);
}

/**
 * 抛出型封装：不是合法标识符则抛 Error，避免动态拼接处静默通过。
 */
export function assertSafeIdentifier(name: unknown, context: string = 'identifier'): asserts name is string {
  if (!isSafeIdentifier(name)) {
    throw new Error(
      `[sql-safety] 不安全的 ${context}: ${JSON.stringify(name)}。` +
      `仅允许 [a-zA-Z_][a-zA-Z0-9_]* 且长度 ≤ 64 的标识符。`,
    );
  }
}

/**
 * 把一组标识符用 `,` 连接，每一项均通过白名单校验。
 * 适用于 `IN (...)`、`UPDATE SET col1=?, col2=?` 等场景。
 */
export function joinSafeIdentifiers(names: readonly string[], context: string = 'identifier'): string {
  if (names.length === 0) {
    throw new Error(`[sql-safety] ${context} 列表不能为空`);
  }
  for (const n of names) {
    assertSafeIdentifier(n, context);
  }
  return names.join(', ');
}

/**
 * 生成 N 个 `?` 占位符（用于 `IN (?, ?, ...)`），与同名参数数组配对使用。
 */
export function placeholders(count: number): string {
  if (count <= 0) {
    throw new Error('[sql-safety] placeholders 数量必须 > 0');
  }
  return new Array(count).fill('?').join(', ');
}

/** 常见 SQL 注入 payload 集合（用于 fuzz / 安全测试） */
export const SQL_INJECTION_PAYLOADS: readonly string[] = [
  "' OR '1'='1",
  "'; DROP TABLE users; --",
  "' UNION SELECT * FROM users --",
  "1' OR '1'='1",
  "admin'--",
  "1; UPDATE users SET status=1",
  "/* malicious */",
  "' OR 1=1 #",
  "\\'; DROP TABLE users; --",
  "%27%20OR%201%3D1",
  "<script>alert(1)</script>",
  "' AND SLEEP(5) --",
  "' OR pg_sleep(5) --",
  "'; EXEC xp_cmdshell('dir'); --",
  "0 OR 1=1",
  "0/**/UNION/**/SELECT/**/1",
  "1' UNION SELECT NULL,version()--",
  "1; SELECT * FROM information_schema.tables",
];

/**
 * 检测字符串是否包含 SQL 注入危险模式（启发式，不保证 100% 准确）。
 * 用于对用户输入做粗筛；最终仍应使用 ? 占位符。
 */
const DANGEROUS_PATTERNS: readonly RegExp[] = [
  /['";]/,                          // 引号、分号
  /--/,                              // SQL 单行注释
  /\/\*/,                            // 块注释起始
  /\bUNION\b/i,                      // UNION 注入
  /\bDROP\b/i,                       // DROP
  /\bDELETE\b/i,                     // DELETE
  /\bUPDATE\b/i,                     // UPDATE
  /\bINSERT\b/i,                     // INSERT
  /\bEXEC(UTE)?\b/i,                 // EXEC / EXECUTE
  /\bSLEEP\b/i,                      // 时间盲注
  /\bBENCHMARK\b/i,
  /\bINFORMATION_SCHEMA\b/i,
  /\bPG_SLEEP\b/i,
  /\bWAITFOR\b/i,
  /xp_cmdshell/i,
];

export function containsSqlInjection(value: string): boolean {
  if (typeof value !== 'string') return false;
  // URL 编码 + Unicode 转义统一解码后判断
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    // 非法编码保持原值
  }
  for (const p of DANGEROUS_PATTERNS) {
    if (p.test(decoded)) return true;
  }
  return false;
}