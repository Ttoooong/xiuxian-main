/**
 * 敏感词过滤性能基准（独立运行，非 jest 用例）
 *
 * 运行： npx ts-node server/src/__tests__/utils/sensitive-filter-bench.ts
 * 目标： 1000 词 × 100KB 文本，单次 filter 中位耗时 < 10ms
 *
 * 说明：本文件不以 .test.ts 结尾，jest 不会收集它，因此 `npm test` 不受影响。
 */

import { SensitiveWordFilter } from '../../utils/sensitive-filter';

function percentile(sorted: number[], p: number): number {
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

function main(): void {
  const WORD_COUNT = 1000;
  const TEXT_BYTES = 100_000;
  const RUNS = 200;

  const words = Array.from({ length: WORD_COUNT }, (_, i) => `sensword${i}pattern`);
  const filter = new SensitiveWordFilter(words);

  const chunk = '正常聊天内容一切安好abcdefg ';
  let text = chunk.repeat(Math.ceil(TEXT_BYTES / chunk.length));
  text = 'sensword0pattern ' + text + ' sensword999pattern';

  // warmup
  for (let i = 0; i < 20; i++) filter.filter(text);

  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const t0 = process.hrtime.bigint();
    filter.filter(text);
    const t1 = process.hrtime.bigint();
    times.push(Number(t1 - t0) / 1e6);
  }
  times.sort((a, b) => a - b);

  const p50 = percentile(times, 50);
  const p95 = percentile(times, 95);
  const p99 = percentile(times, 99);

  /* eslint-disable no-console */
  console.log('=== Sensitive Word Filter Benchmark ===');
  console.log(`words        : ${filter.size}`);
  console.log(`text length  : ${text.length} chars (~${Math.round(text.length / 1024)}KB)`);
  console.log(`runs         : ${RUNS}`);
  console.log(`P50 filter   : ${p50.toFixed(3)} ms`);
  console.log(`P95 filter   : ${p95.toFixed(3)} ms`);
  console.log(`P99 filter   : ${p99.toFixed(3)} ms`);
  console.log(`target       : P50 < 10 ms -> ${p50 < 10 ? 'PASS ✅' : 'FAIL ❌'}`);
  /* eslint-enable no-console */

  process.exit(p50 < 10 ? 0 : 1);
}

main();
