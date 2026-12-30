import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export function createSupabaseClient(
  supabaseUrl: string,
  publishableKey: string,
): SupabaseClient {
  return createClient(supabaseUrl, publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}
