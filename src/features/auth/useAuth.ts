import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient, invokeAuthedApi } from './supabase';

export interface UserProfile {
  id: string;
  username: string | null;
  display_name: string;
  avatar_path: string | null;
  avatar_url: string | null;
}

interface ProfileApiResponse {
  profile: {
    id: string;
    username: string | null;
    displayName: string;
    avatarPath: string | null;
    avatarUrl: string | null;
  };
}

function hasPendingAuthInUrlOrStorage(): boolean {
  if (typeof window === 'undefined') return false;
  const search = window.location.search;
  const hash = window.location.hash;
  if (search.includes('code=') || hash.includes('access_token=')) {
    return true;
  }
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        return true;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return false;
}

export function useAuth() {
  const client = getSupabaseClient();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(
    () => !client || !hasPendingAuthInUrlOrStorage(),
  );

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
  const accessToken = session?.access_token ?? null;

  const profileQuery = useQuery<UserProfile | null>({
    queryKey: ['profile', userId],
    enabled: Boolean(client && userId && accessToken),
    queryFn: async () => {
      if (!accessToken) return null;
      const res = await invokeAuthedApi<ProfileApiResponse>(
        'profile-api',
        { action: 'me' },
        accessToken,
      );
      return {
        id: res.profile.id,
        username: res.profile.username,
        display_name: res.profile.displayName,
        avatar_path: res.profile.avatarPath,
        avatar_url: res.profile.avatarUrl,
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
