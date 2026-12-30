import type { SupabaseClient } from '@supabase/supabase-js';
import { callEdgeFunction } from '../../core/apiClient';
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
  if (
    missing.includes('VITE_SUPABASE_URL') ||
    missing.includes('VITE_SUPABASE_PUBLISHABLE_KEY')
  ) {
    return null;
  }
  cachedClient = createSupabaseClient(
    config.supabaseUrl,
    config.supabasePublishableKey,
  );
  return cachedClient;
}

export async function invokeAuthedApi<TResponse>(
  functionName: string,
  body: Record<string, unknown>,
  accessTokenOverride?: string,
): Promise<TResponse> {
  const client = getSupabaseClient();
  const config = getPublicConfig();
  if (!client) {
    throw new Error('Supabase configuration is missing.');
  }

  let token = accessTokenOverride;
  if (!token) {
    const { data } = await client.auth.getSession();
    token = data.session?.access_token;
  }
  if (!token) {
    throw new Error('You are not signed in.');
  }

  return callEdgeFunction<TResponse>(
    config.supabaseUrl,
    config.supabasePublishableKey,
    token,
    functionName,
    body,
  );
}
