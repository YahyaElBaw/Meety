import { describe, expect, it } from 'vitest';
import { APP_NAME, getMissingConfigKeys, readPublicConfig } from './config';

describe('config', () => {
  it('defines APP_NAME as Meety', () => {
    expect(APP_NAME).toBe('Meety');
  });

  it('trims public config values and strips trailing slash from supabaseUrl', () => {
    const config = readPublicConfig({
      VITE_SUPABASE_URL: ' https://demo.supabase.co/ ',
      VITE_SUPABASE_PUBLISHABLE_KEY: ' sb_publishable_123 ',
      VITE_LIVEKIT_URL: ' wss://demo.livekit.cloud ',
    });

    expect(config).toEqual({
      supabaseUrl: 'https://demo.supabase.co',
      supabasePublishableKey: 'sb_publishable_123',
      livekitUrl: 'wss://demo.livekit.cloud',
      vapidPublicKey: '',
    });
    expect(getMissingConfigKeys(config)).toEqual([]);
  });

  it('reports missing public config keys', () => {
    const config = readPublicConfig({});
    expect(getMissingConfigKeys(config)).toEqual([
      'VITE_SUPABASE_URL',
      'VITE_SUPABASE_PUBLISHABLE_KEY',
      'VITE_LIVEKIT_URL',
    ]);
  });
});
