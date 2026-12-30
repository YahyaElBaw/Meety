import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { getSignedAvatarUrl, getSupabaseClient } from './supabase';

export interface UserProfile {
  id: string;
  username: string | null;
  display_name: string;
  avatar_path: string | null;
  avatar_url: string | null;
}

export function useAuth() {
  const client = getSupabaseClient();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(!client);

  useEffect(() => {
    if (!client) return;
    let active = true;

    void client.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      setSessionReady(true);
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setSessionReady(true);
      if (!nextSession) {
        queryClient.removeQueries({ queryKey: ['profile'] });
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client, queryClient]);

  const userId = session?.user?.id ?? null;

  const profileQuery = useQuery<UserProfile | null>({
    queryKey: ['profile', userId],
    enabled: Boolean(client && userId),
    queryFn: async () => {
      if (!client || !userId) return null;
      const { data, error } = await client
        .from('profiles')
        .select('id, username, display_name, avatar_path')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;
      if (!data) return null;

      const avatarUrl = await getSignedAvatarUrl(client, data.avatar_path);
      return {
        id: data.id,
        username: data.username,
        display_name: data.display_name,
        avatar_path: data.avatar_path,
        avatar_url: avatarUrl,
      };
    },
  });

  return {
    client,
    session,
    sessionReady,
    profile: profileQuery.data ?? null,
    profileLoading: profileQuery.isLoading,
    refetchProfile: profileQuery.refetch,
  };
}
