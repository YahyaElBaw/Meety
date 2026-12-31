import { describe, expect, it } from 'vitest';
import { isAppleTouchDevice, urlBase64ToUint8Array } from './pushHelpers';

describe('pushHelpers', () => {
  it('decodes base64url VAPID key to Uint8Array', () => {
    const bytes = urlBase64ToUint8Array('AQID');
    expect(Array.from(bytes)).toEqual([1, 2, 3]);
  });

  it('detects iPhone/iPad touch devices', () => {
    expect(isAppleTouchDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe(true);
    expect(isAppleTouchDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toBe(false);
  });
});
