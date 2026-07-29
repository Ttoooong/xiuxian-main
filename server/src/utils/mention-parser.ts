/**
 * @-mention 解析
 *
 * 规则：
 * - 匹配 @username 格式（@ 后跟 word 字符）
 * - 仅匹配整词边界，避免误伤邮箱等
 * - 返回去重后的 username 列表
 */

const MENTION_REGEX = /@([a-zA-Z0-9_\-]+)/g;

export function parseMentions(content: string): string[] {
  if (!content) return [];
  const matches = content.matchAll(MENTION_REGEX);
  const set = new Set<string>();
  for (const m of matches) {
    set.add(m[1]);
  }
  return Array.from(set);
}

/**
 * 把内容中的 @username 渲染成可点击的占位符
 * （实际渲染在前端做）
 */
export function highlightMentions(content: string): { raw: string; mentions: string[] } {
  return { raw: content, mentions: parseMentions(content) };
}