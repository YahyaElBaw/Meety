export const APP_NAME = 'Meety';

export interface PublicConfig {
  supabaseUrl: string;
  supabasePublishableKey: string;
  livekitUrl: string;
  vapidPublicKey: string;
}

export function readPublicConfig(
  env: Record<string, string | undefined>,
): PublicConfig {
  return {
    supabaseUrl: (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, ''),
    supabasePublishableKey: (env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim(),
    livekitUrl: (env.VITE_LIVEKIT_URL ?? '').trim(),
    vapidPublicKey: (env.VITE_VAPID_PUBLIC_KEY ?? '').trim(),
  };
}

export function getMissingConfigKeys(config: PublicConfig): string[] {
  const missing: string[] = [];
  if (!config.supabaseUrl) missing.push('VITE_SUPABASE_URL');
  if (!config.supabasePublishableKey) {
    missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');
  }
  if (!config.livekitUrl) missing.push('VITE_LIVEKIT_URL');
  return missing;
}
