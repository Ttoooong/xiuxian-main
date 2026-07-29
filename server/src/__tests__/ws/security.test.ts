import { sensitiveWordFilter } from '../../utils/sensitive-filter';
import { parseMentions } from '../../utils/mention-parser';

describe('Security — Sensitive Word Filter (behavioral)', () => {
  it('should detect words in default list', () => {
    // The actual sensitive word list has been replaced with sanitized tokens
    // for safety. We test the actual behavior with what's in the source.
    const words = (sensitiveWordFilter as any).words as string[];
    expect(words.length).toBeGreaterThan(0);
    // First word should be detected
    if (words.length > 0) {
      const first = words[0];
      expect(sensitiveWordFilter.contains(first)).toBe(true);
    }
  });

  it('should return false for empty input', () => {
    expect(sensitiveWordFilter.contains('')).toBe(false);
    // @ts-expect-error - intentionally wrong type
    expect(sensitiveWordFilter.contains(null)).toBe(false);
    // @ts-expect-error - intentionally wrong type
    expect(sensitiveWordFilter.contains(undefined)).toBe(false);
  });

  it('should be case-insensitive', () => {
    sensitiveWordFilter.addWords(['TESTWORD']);
    expect(sensitiveWordFilter.contains('testword')).toBe(true);
    expect(sensitiveWordFilter.contains('TESTWORD')).toBe(true);
    expect(sensitiveWordFilter.contains('TestWord')).toBe(true);
  });

  it('should filter and replace with asterisks', () => {
    sensitiveWordFilter.addWords(['SECRETSECRET']);
    const result = sensitiveWordFilter.filter('say SECRETSECRET loud');
    expect(result).toContain('*');
    expect(result).not.toContain('SECRETSECRET');
    // Length preserved: SECRETSECRET (12 chars) -> 12 asterisks
    expect(result.length).toBe('say SECRETSECRET loud'.length);
  });

  it('should preserve length when replacing', () => {
    sensitiveWordFilter.addWords(['AB']);
    const result = sensitiveWordFilter.filter('XY AB Z');
    expect(result).toBe('XY ** Z');
    expect(result.length).toBe('XY AB Z'.length);
  });

  it('should filter multiple sensitive words in same text', () => {
    sensitiveWordFilter.addWords(['FOO', 'BAR']);
    const result = sensitiveWordFilter.filter('FOO and BAR');
    expect(result).not.toContain('FOO');
    expect(result).not.toContain('BAR');
    expect(result).toContain('***');
    expect(result).toContain('***');
  });

  it('should support adding custom words', () => {
    sensitiveWordFilter.addWords(['CUSTOM_TOKEN_XYZ']);
    expect(sensitiveWordFilter.contains('has CUSTOM_TOKEN_XYZ here')).toBe(true);
    const result = sensitiveWordFilter.filter('CUSTOM_TOKEN_XYZ');
    expect(result).not.toContain('CUSTOM_TOKEN_XYZ');
    expect(result).toBe('*'.repeat('CUSTOM_TOKEN_XYZ'.length));
  });

  it('should not crash on null/undefined filter input', () => {
    // @ts-expect-error - intentionally wrong type
    expect(() => sensitiveWordFilter.filter(null)).not.toThrow();
    // @ts-expect-error - intentionally wrong type
    expect(() => sensitiveWordFilter.filter(undefined)).not.toThrow();
  });

  it('should preserve non-sensitive text unchanged', () => {
    sensitiveWordFilter.addWords(['UNIQUE_SENSITIVE_TOKEN']);
    const clean = 'this is a perfectly fine sentence';
    expect(sensitiveWordFilter.filter(clean)).toBe(clean);
  });
});

describe('Security — Mention Parser Edge Cases', () => {
  it('should not allow @-injection (no whitespace)', () => {
    expect(parseMentions('@')).toEqual([]);
    expect(parseMentions('@@@@')).toEqual([]);
  });

  it('should not match usernames with non-word chars in the middle', () => {
    // The regex stops at '.', so @user.name extracts 'user' (not 'user.name')
    expect(parseMentions('@user.name')).toEqual(['user']);
    // Space breaks the match
    expect(parseMentions('@user name')).toEqual(['user']);
  });

  it('should extract long usernames', () => {
    const longName = 'a'.repeat(200);
    const result = parseMentions(`@${longName}`);
    expect(result[0].length).toBe(200);
  });

  it('should extract mentions from text with code fences (parser is permissive)', () => {
    // The parser intentionally does not strip code blocks — that's a higher-level
    // responsibility. This test documents current behavior.
    const result = parseMentions('```code``` @user ```end```');
    expect(result).toEqual(['user']);
  });
});

describe('Security — Input Sanitization', () => {
  it('should handle SQL-like inputs safely in mentions', () => {
    // Mentions shouldn't allow SQL chars (only word chars)
    expect(parseMentions("@admin' OR '1'='1")).toEqual(['admin']);
  });

  it('should handle unicode and emoji', () => {
    expect(parseMentions('@user 你好 🎉')).toEqual(['user']);
  });

  it('should not match paths with special chars', () => {
    expect(parseMentions('@/etc/passwd')).toEqual([]);
  });

  it('should handle empty string safely', () => {
    expect(parseMentions('')).toEqual([]);
  });
});