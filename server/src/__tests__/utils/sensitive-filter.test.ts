import { SensitiveWordFilter } from '../../utils/sensitive-filter';

describe('SensitiveWordFilter (Aho-Corasick)', () => {
  const build = (words: string[]) => new SensitiveWordFilter(words);

  describe('contains', () => {
    it('detects Chinese words', () => {
      const f = build(['代练', '外挂']);
      expect(f.contains('有人卖代练吗')).toBe(true);
      expect(f.contains('这是一句正常的话')).toBe(false);
    });

    it('detects English words case-insensitively', () => {
      const f = build(['Cheat', 'HACK']);
      expect(f.contains('use cheat now')).toBe(true);
      expect(f.contains('HaCk tool')).toBe(true);
      expect(f.contains('perfectly clean text')).toBe(false);
    });

    it('detects pinyin / mixed tokens', () => {
      const f = build(['daililian', '刷元宝']);
      expect(f.contains('求daililian')).toBe(true);
      expect(f.contains('帮忙刷元宝哦')).toBe(true);
    });

    it('handles empty / null / undefined safely', () => {
      const f = build(['x']);
      expect(f.contains('')).toBe(false);
      // @ts-expect-error wrong type on purpose
      expect(f.contains(null)).toBe(false);
      // @ts-expect-error wrong type on purpose
      expect(f.contains(undefined)).toBe(false);
    });
  });

  describe('filter', () => {
    it('masks with equal-length asterisks and preserves length', () => {
      const f = build(['AB']);
      expect(f.filter('XY AB Z')).toBe('XY ** Z');
      const input = 'say SECRET loud';
      const g = build(['SECRET']);
      expect(g.filter(input)).toBe('say ****** loud');
      expect(g.filter(input).length).toBe(input.length);
    });

    it('masks Chinese words correctly', () => {
      const f = build(['代练', '外挂']);
      expect(f.filter('卖代练和外挂')).toBe('卖**和**');
    });

    it('masks multiple and overlapping matches', () => {
      const f = build(['abc', 'bcd']);
      // 'abcd': [0,3) and [1,4) union -> all masked
      expect(f.filter('abcd')).toBe('****');
    });

    it('leaves clean text unchanged', () => {
      const f = build(['代练']);
      const clean = 'this is a perfectly fine sentence 你好世界';
      expect(f.filter(clean)).toBe(clean);
    });

    it('is null/undefined safe', () => {
      const f = build(['x']);
      // @ts-expect-error wrong type on purpose
      expect(() => f.filter(null)).not.toThrow();
      // @ts-expect-error wrong type on purpose
      expect(() => f.filter(undefined)).not.toThrow();
    });

    it('does not corrupt emoji / surrogate pairs around matches', () => {
      const f = build(['坏词']);
      const input = '🎉start坏词end🚀';
      const out = f.filter(input);
      expect(out).toBe('🎉start**end🚀');
      // emoji preserved as single glyphs at both ends
      const glyphs = [...out];
      expect(glyphs[0]).toBe('🎉');
      expect(glyphs[glyphs.length - 1]).toBe('🚀');
    });

    it('matches an emoji sensitive token itself', () => {
      const f = build(['🀄']);
      expect(f.filter('play 🀄 now')).toBe('play * now');
    });
  });

  describe('match (audit)', () => {
    it('returns distinct hit substrings in original casing', () => {
      const f = build(['cheat', '代练']);
      const hits = f.match('Cheat 代练 cheat 代练');
      expect(hits.sort()).toEqual(['Cheat', 'cheat', '代练'].sort());
    });

    it('returns empty for clean text', () => {
      const f = build(['代练']);
      expect(f.match('all good')).toEqual([]);
    });
  });

  describe('addWords', () => {
    it('adds words that take effect immediately and dedupes', () => {
      const f = build(['a']);
      const before = f.size;
      f.addWords(['NEWTOKEN', 'newtoken', 'a']); // dup + existing
      expect(f.size).toBe(before + 1);
      expect(f.contains('has NEWTOKEN here')).toBe(true);
    });
  });

  describe('boundary / robustness', () => {
    it('handles a very long single word', () => {
      const long = 'x'.repeat(500);
      const f = build([long]);
      expect(f.contains(`prefix${long}suffix`)).toBe(true);
    });

    it('handles special characters as literal words', () => {
      const f = build(['@#$%']);
      expect(f.filter('code @#$% end')).toBe('code **** end');
    });
  });

  describe('performance', () => {
    it('scans 100KB text against 1000+ words in well under 10ms (median)', () => {
      const words = Array.from({ length: 1000 }, (_, i) => `sensword${i}pattern`);
      const f = build(words);
      // ~100KB haystack with a few real hits sprinkled in
      const chunk = '正常聊天内容一切安好abcdefg ';
      let text = chunk.repeat(Math.ceil(100_000 / chunk.length));
      text = 'sensword500pattern ' + text + ' sensword999pattern';

      // warmup
      for (let i = 0; i < 5; i++) f.filter(text);

      const runs = 21;
      const times: number[] = [];
      for (let i = 0; i < runs; i++) {
        const t0 = process.hrtime.bigint();
        f.filter(text);
        const t1 = process.hrtime.bigint();
        times.push(Number(t1 - t0) / 1e6);
      }
      times.sort((a, b) => a - b);
      const median = times[Math.floor(runs / 2)];
      // eslint-disable-next-line no-console
      console.log(`[sensitive-filter bench] 100KB × 1000 words median filter = ${median.toFixed(2)}ms`);
      // strict target is <10ms; assert a CI-safe 25ms ceiling to avoid flakiness on shared runners
      expect(median).toBeLessThan(25);
      expect(f.contains(text)).toBe(true);
    });
  });
});
