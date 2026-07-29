/**
 * 敏感词过滤（生产级）
 *
 * - 词库文件化：启动时从 `data/sensitive_words.txt` 加载（缺失时回退到 example 词库 / 内置种子）
 * - 热更新：监听词库文件 mtime，变更后自动重建自动机（无需重启）
 * - 匹配算法：Aho-Corasick 多模式匹配，O(n) 单次扫描，千级词库仍可毫秒级完成
 * - 大小写不敏感；等长星号替换，保留原文长度与非敏感内容
 *
 * 词库来源与维护流程见 docs/sensitive-word-management.md。
 */

import fs from 'fs';
import path from 'path';
import { logger } from './logger';

/**
 * 内置种子词库——仅作为词库文件完全缺失时的最后兜底，保证过滤器始终非空可用。
 * 真实生产词库通过运维分发到 data/sensitive_words.txt（≥1000 词），不入库。
 */
const BUILTIN_SEED_WORDS = [
  '代练', '代充', '外挂', '私服', '刷元宝', '刷灵石', '低价充值',
  '博彩', '赌博', '菠菜网', '六合彩', '色情', '裸聊', '开票',
  '加我微信', '加我qq', '扫码领', '一元夺宝', '兼职刷单',
];

/**
 * Aho-Corasick 自动机：多模式串匹配。
 * 所有模式以小写形式插入；匹配时对输入同样小写化，索引与原文一一对应
 * （CJK + ASCII 域下 toLowerCase 不改变长度）。
 */
class AhoCorasick {
  private next: Array<Map<string, number>> = [new Map()];
  private fail: number[] = [0];
  /** 每个节点结束的模式长度集合（含 fail 链上传播的字典后缀） */
  private lengths: Array<Set<number>> = [new Set()];

  constructor(patterns: string[]) {
    for (const p of patterns) this.insert(p);
    this.build();
  }

  private insert(pattern: string): void {
    if (!pattern) return;
    let node = 0;
    for (const ch of pattern) {
      let nxt = this.next[node].get(ch);
      if (nxt === undefined) {
        nxt = this.next.length;
        this.next.push(new Map());
        this.fail.push(0);
        this.lengths.push(new Set());
        this.next[node].set(ch, nxt);
      }
      node = nxt;
    }
    this.lengths[node].add([...pattern].length);
  }

  private build(): void {
    const queue: number[] = [];
    for (const child of this.next[0].values()) {
      this.fail[child] = 0;
      queue.push(child);
    }
    while (queue.length) {
      const node = queue.shift()!;
      for (const [ch, child] of this.next[node]) {
        let f = this.fail[node];
        while (f !== 0 && !this.next[f].has(ch)) f = this.fail[f];
        const fchild = this.next[f].get(ch);
        this.fail[child] = fchild !== undefined && fchild !== child ? fchild : 0;
        // 传播字典后缀：fail 节点能匹配的模式，本节点结束时同样匹配
        for (const len of this.lengths[this.fail[child]]) this.lengths[child].add(len);
        queue.push(child);
      }
    }
  }

  /**
   * 返回所有命中区间 [start, end)（基于码点序列的下标）。
   * @param haystack 已小写化的码点数组
   */
  matchRanges(haystack: string[]): Array<[number, number]> {
    const ranges: Array<[number, number]> = [];
    let node = 0;
    for (let i = 0; i < haystack.length; i++) {
      const ch = haystack[i];
      while (node !== 0 && !this.next[node].has(ch)) node = this.fail[node];
      node = this.next[node].get(ch) ?? 0;
      if (this.lengths[node].size === 0) continue;
      for (const len of this.lengths[node]) ranges.push([i - len + 1, i + 1]);
    }
    return ranges;
  }

  hasMatch(haystack: string[]): boolean {
    let node = 0;
    for (let i = 0; i < haystack.length; i++) {
      const ch = haystack[i];
      while (node !== 0 && !this.next[node].has(ch)) node = this.fail[node];
      node = this.next[node].get(ch) ?? 0;
      if (this.lengths[node].size > 0) return true;
    }
    return false;
  }
}

class SensitiveWordFilter {
  /** 去重后的小写词表（保留为字段以兼容既有测试通过反射读取） */
  private words: string[] = [];
  private wordSet = new Set<string>();
  private automaton: AhoCorasick = new AhoCorasick([]);
  private loadedFrom: string | null = null;
  private watcher: fs.StatWatcher | null = null;

  constructor(initialWords?: string[]) {
    if (initialWords) {
      this.setWords(initialWords);
      return;
    }
    const loaded = this.loadFromFile();
    if (loaded.length === 0) {
      logger.warn('[sensitive-filter] 未找到词库文件，使用内置种子词库兜底');
      this.setWords(BUILTIN_SEED_WORDS);
    } else {
      this.setWords(loaded);
    }
  }

  /** 解析词库文件路径：环境变量 > 生产词库 > 示例词库 */
  private resolveWordFile(): string | null {
    const candidates: string[] = [];
    if (process.env.SENSITIVE_WORDS_FILE) candidates.push(process.env.SENSITIVE_WORDS_FILE);
    for (const base of [path.resolve(__dirname, '../../data'), path.resolve(process.cwd(), 'data')]) {
      candidates.push(path.join(base, 'sensitive_words.txt'));
      candidates.push(path.join(base, 'sensitive_words.example.txt'));
    }
    for (const c of candidates) {
      try {
        if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
      } catch {
        /* ignore */
      }
    }
    return null;
  }

  /** 从词库文件读取并解析（跳过空行与 # 注释行） */
  private loadFromFile(): string[] {
    const file = this.resolveWordFile();
    if (!file) return [];
    try {
      const raw = fs.readFileSync(file, 'utf8');
      const parsed = raw
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(l => l.length > 0 && !l.startsWith('#'));
      this.loadedFrom = file;
      return parsed;
    } catch (error) {
      logger.error('[sensitive-filter] 读取词库文件失败', { file, error });
      return [];
    }
  }

  /** 用给定词表重建过滤器（小写去重） */
  private setWords(words: string[]): void {
    this.wordSet = new Set<string>();
    for (const w of words) {
      const norm = w.trim().toLowerCase();
      if (norm) this.wordSet.add(norm);
    }
    this.words = [...this.wordSet];
    this.automaton = new AhoCorasick(this.words);
  }

  /**
   * 启动：加载词库并开启文件热更新监听。
   * 在应用启动时调用一次（测试环境不监听，避免残留句柄）。
   */
  initialize(): void {
    logger.info(
      `[sensitive-filter] 已加载 ${this.words.length} 个敏感词` +
        (this.loadedFrom ? ` (来源: ${path.basename(this.loadedFrom)})` : ' (内置种子)')
    );
    if (process.env.NODE_ENV === 'test') return;
    this.startWatching();
  }

  private startWatching(): void {
    if (!this.loadedFrom || this.watcher) return;
    const file = this.loadedFrom;
    this.watcher = fs.watchFile(file, { interval: 30_000 }, (curr, prev) => {
      if (curr.mtimeMs === prev.mtimeMs) return;
      logger.info('[sensitive-filter] 检测到词库文件变更，重新加载...');
      const reloaded = this.loadFromFile();
      if (reloaded.length > 0) {
        this.setWords(reloaded);
        logger.info(`[sensitive-filter] 热更新完成，当前 ${this.words.length} 个敏感词`);
      } else {
        logger.warn('[sensitive-filter] 热更新读到空词库，保留原有词表');
      }
    }) as unknown as fs.StatWatcher;
  }

  /** 停止文件监听（优雅关闭时调用） */
  stopWatching(): void {
    if (this.loadedFrom && this.watcher) {
      fs.unwatchFile(this.loadedFrom);
      this.watcher = null;
    }
  }

  /** 当前词库大小 */
  get size(): number {
    return this.words.length;
  }

  /** 检查文本是否含敏感词 */
  contains(text: string): boolean {
    if (!text) return false;
    return this.automaton.hasMatch([...text.toLowerCase()]);
  }

  /** 返回命中的敏感词（去重，原文大小写），用于审计告警 */
  match(text: string): string[] {
    if (!text) return [];
    const chars = [...text];
    const lower = chars.map(c => c.toLowerCase());
    const hits = new Set<string>();
    for (const [start, end] of this.automaton.matchRanges(lower)) {
      hits.add(chars.slice(start, end).join(''));
    }
    return [...hits];
  }

  /** 将敏感词替换为等长星号，保留非敏感内容 */
  filter(text: string): string {
    if (!text) return text;
    const chars = [...text];
    const lower = chars.map(c => c.toLowerCase());
    const ranges = this.automaton.matchRanges(lower);
    if (ranges.length === 0) return text;
    const masked = new Array<boolean>(chars.length).fill(false);
    for (const [start, end] of ranges) {
      for (let i = start; i < end; i++) masked[i] = true;
    }
    for (let i = 0; i < chars.length; i++) {
      if (masked[i]) chars[i] = '*';
    }
    return chars.join('');
  }

  /** 动态添加敏感词（立即生效，重建自动机） */
  addWords(words: string[]): void {
    const merged = [...this.words];
    for (const w of words) {
      const norm = w.trim().toLowerCase();
      if (norm && !this.wordSet.has(norm)) merged.push(norm);
    }
    this.setWords(merged);
  }
}

export const sensitiveWordFilter = new SensitiveWordFilter();
export { SensitiveWordFilter };
