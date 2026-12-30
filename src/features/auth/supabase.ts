import type { SupabaseClient } from '@supabase/supabase-js';
import { getMissingConfigKeys, readPublicConfig } from '../../core/config';
import { createSupabaseClient } from '../../core/supabaseClient';

let cachedClient: SupabaseClient | null = null;

export function getPublicConfig() {
  return readPublicConfig(
    import.meta.env as Record<string, string | undefined>,
  );
}

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  const config = getPublicConfig();
  const missing = getMissingConfigKeys(config);
  if (missing.includes('VITE_SUPABASE_URL') || missing.includes('VITE_SUPABASE_PUBLISHABLE_KEY')) {
    return null;
  }
  cachedClient = createSupabaseClient(
    config.supabaseUrl,
    config.supabasePublishableKey,
  );
  return cachedClient;
}

export async function getSignedAvatarUrl(
  client: SupabaseClient,
  avatarPath: string | null | undefined,
): Promise<string | null> {
  if (!avatarPath) return null;
  const { data, error } = await client.storage
    .from('avatars')
    .createSignedUrl(avatarPath, 3600);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
