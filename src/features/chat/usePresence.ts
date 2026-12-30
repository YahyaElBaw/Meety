import { useEffect, useState } from 'react';
import { getSupabaseClient } from '../auth/supabase';

export function useOnlineUsers(userId: string | null): Set<string> {
  const [onlineIds, setOnlineIds] = useState<Set<string>>(() => new Set());
  const client = getSupabaseClient();

  useEffect(() => {
    if (!client || !userId) return;

    const channel = client.channel('meety-presence', {
      config: { presence: { key: userId } },
    });

    const syncState = () => {
      const state = channel.presenceState();
      setOnlineIds(new Set(Object.keys(state)));
    };

    channel
      .on('presence', { event: 'sync' }, syncState)
      .on('presence', { event: 'join' }, syncState)
      .on('presence', { event: 'leave' }, syncState)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ onlineAt: new Date().toISOString() });
        }
      });

    return () => {
      void client.removeChannel(channel);
    };
  }, [client, userId]);

  return onlineIds;
}
