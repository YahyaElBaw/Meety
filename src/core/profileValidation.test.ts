import { describe, expect, it } from 'vitest';
import {
  normalizeUsername,
  validateDisplayName,
  validateUsername,
} from './profileValidation';

describe('profileValidation', () => {
  it('normalizes usernames by trimming, lowercasing, and removing leading @', () => {
    expect(normalizeUsername(' @Lina_Haddad ')).toBe('lina_haddad');
  });

  it('accepts valid usernames and rejects invalid ones', () => {
    expect(validateUsername('lina_27')).toBeNull();
    expect(validateUsername('')).not.toBeNull();
    expect(validateUsername('ab')).not.toBeNull();
    expect(validateUsername('bad-name!')).not.toBeNull();
  });

  it('validates display names', () => {
    expect(validateDisplayName('Lina Haddad')).toBeNull();
    expect(validateDisplayName('   ')).not.toBeNull();
    expect(validateDisplayName('a'.repeat(61))).not.toBeNull();
  });
});
