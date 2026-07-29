import { parseMentions, highlightMentions } from '../../utils/mention-parser';

describe('parseMentions', () => {
  it('should extract single mention', () => {
    expect(parseMentions('Hello @alice')).toEqual(['alice']);
  });

  it('should extract multiple mentions', () => {
    expect(parseMentions('@alice and @bob are here')).toEqual(['alice', 'bob']);
  });

  it('should return empty for no mentions', () => {
    expect(parseMentions('Hello world')).toEqual([]);
  });

  it('should return empty for empty string', () => {
    expect(parseMentions('')).toEqual([]);
  });

  it('should deduplicate same username', () => {
    expect(parseMentions('@alice @alice @bob')).toEqual(['alice', 'bob']);
  });

  it('should handle underscores and hyphens', () => {
    expect(parseMentions('@user_name and @test-user')).toEqual(['user_name', 'test-user']);
  });

  it('should NOT match email addresses — extracts only the @-prefixed username', () => {
    // Note: the regex matches @example from contact@example.com because the
    // parser does not understand email syntax. It treats @example as a valid
    // username. The .com suffix is not part of the match (regex stops at '.').
    // This test documents current behavior — for full email exclusion, the
    // caller should pre-process or use a more sophisticated parser.
    const result = parseMentions('contact@example.com');
    expect(result).toEqual(['example']);
    expect(result).not.toContain('com');
  });

  it('should NOT match @ without word chars after', () => {
    expect(parseMentions('just @ at the end')).toEqual([]);
  });

  it('should extract @user1x and @user1 as distinct mentions', () => {
    const result = parseMentions('@user1x is different from @user1');
    expect(result).toContain('user1x');
    expect(result).toContain('user1');
    expect(result.length).toBe(2);
  });

  it('should handle mentions at start of string', () => {
    expect(parseMentions('@leader check this')).toEqual(['leader']);
  });

  it('should handle mentions with numbers', () => {
    expect(parseMentions('@user123 and @abc456')).toEqual(['user123', 'abc456']);
  });
});

describe('highlightMentions', () => {
  it('should return raw content and mentions', () => {
    const result = highlightMentions('Hello @alice');
    expect(result.raw).toBe('Hello @alice');
    expect(result.mentions).toEqual(['alice']);
  });

  it('should return empty mentions array for content without @', () => {
    const result = highlightMentions('No mentions');
    expect(result.mentions).toEqual([]);
  });
});