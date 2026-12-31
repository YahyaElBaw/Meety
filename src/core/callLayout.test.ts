import { describe, expect, it } from 'vitest';
import { getGroupGridClass } from './callLayout';

describe('callLayout', () => {
  it('computes responsive grid classes for 1 to 8 participants', () => {
    expect(getGroupGridClass(1)).toBe('grid-cols-1');
    expect(getGroupGridClass(2)).toBe('grid-cols-1 sm:grid-cols-2');
    expect(getGroupGridClass(4)).toBe('grid-cols-2');
    expect(getGroupGridClass(6)).toBe('grid-cols-2 lg:grid-cols-3');
    expect(getGroupGridClass(8)).toBe('grid-cols-2 lg:grid-cols-4');
  });
});
