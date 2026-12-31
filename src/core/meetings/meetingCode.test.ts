import { describe, expect, it } from 'vitest';
import { normalizeMeetingCodeInput } from './meetingCode';

describe('meetingCode', () => {
  it('normalizes codes with or without dashes and full /m/ links', () => {
    expect(normalizeMeetingCodeInput('abc-defg-hij')).toBe('abc-defg-hij');
    expect(normalizeMeetingCodeInput('ABCDEFG-HIJ')).toBe('abc-defg-hij');
    expect(normalizeMeetingCodeInput('abcdefghij')).toBe('abc-defg-hij');
    expect(
      normalizeMeetingCodeInput('https://meety.pages.dev/m/abc-defg-hij?x=1'),
    ).toBe('abc-defg-hij');
    expect(normalizeMeetingCodeInput('/m/abcdefghij/')).toBe('abc-defg-hij');
  });

  it('rejects invalid codes', () => {
    expect(normalizeMeetingCodeInput('')).toBeNull();
    expect(normalizeMeetingCodeInput('abc-12')).toBeNull();
    expect(normalizeMeetingCodeInput('abc-defg-hi!')).toBeNull();
  });
});
