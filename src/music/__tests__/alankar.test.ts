import { describe, expect, it } from 'vitest';
import { generateAlankar, parseDegreePattern } from '../alankar';
import { parseNotation } from '../parser';

describe('alankar generator', () => {
  const aroha = "S R G m P D N S'";
  const avaroha = "S' N D P m G R S";

  it('parses custom degree patterns and rejects invalid chars', () => {
    expect(parseDegreePattern('123')).toEqual([0, 1, 2]);
    expect(parseDegreePattern('1 3')).toEqual([0, 2]);
    expect(typeof parseDegreePattern('1x3')).toBe('string');
    expect(typeof parseDegreePattern('')).toBe('string');
  });

  it('generates pairs, threes, and skip-one alankars that parse cleanly', () => {
    const pairs = generateAlankar(aroha, avaroha, '12');
    expect(pairs.error).toBeUndefined();
    expect(pairs.notation).toContain('S R | R G | G m');
    expect(parseNotation(pairs.notation).errors).toHaveLength(0);

    const threes = generateAlankar(aroha, avaroha, '123');
    expect(threes.notation).toContain('S R G | R G m');
    expect(parseNotation(threes.notation).errors).toHaveLength(0);

    const skip = generateAlankar(aroha, avaroha, '13');
    expect(skip.notation).toContain('S G | R m');
    expect(parseNotation(skip.notation).errors).toHaveLength(0);
  });

  it('works with pentatonic raag Bhupali', () => {
    const bhup = generateAlankar("S R G P D S'", "S' D P G R S", '123');
    expect(bhup.error).toBeUndefined();
    expect(bhup.notation).toContain("S R G | R G P | G P D | P D S'");
    expect(parseNotation(bhup.notation).errors).toHaveLength(0);
  });
});
