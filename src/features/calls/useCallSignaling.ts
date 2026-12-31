import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ActiveCallInfo, CallType } from '../../core/callStateMachine';
import { playNotificationChime } from '../../core/notificationSound';
import { getSupabaseClient, invokeAuthedApi } from '../auth/supabase';
import { useCallStore } from './callStore';
import { playCallAcceptSfx, playCallEndSfx } from './useRingtone';

const RING_TIMEOUT_MS = 45_000;
export const CLIENT_DEVICE_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `dev-${Math.random().toString(36).slice(2)}`;

export function useCallSignaling(userId: string | null) {
  const client = getSupabaseClient();
  const queryClient = useQueryClient();
  const status = useCallStore((s) => s.status);
  const activeCall = useCallStore((s) => s.call);
  const receiveIncoming = useCallStore((s) => s.receiveIncoming);
  const beginConnecting = useCallStore((s) => s.beginConnecting);
  const markConnected = useCallStore((s) => s.markConnected);
  const endCall = useCallStore((s) => s.endCall);
  const resetCall = useCallStore((s) => s.resetCall);

  // Subscribe to private user channel for incoming call invitations and state updates
  useEffect(() => {
    if (!client || !userId) return;

    const channel = client.channel(`user:${userId}`);

    channel
      .on('broadcast', { event: 'call_invite' }, ({ payload }) => {
        const data = payload as {
          callId: string;
          conversationId: string;
          roomName: string;
          callType: CallType;
          callerId: string;
          callerName: string;
          callerAvatarUrl: string | null;
        };

        receiveIncoming({
          callId: data.callId,
          conversationId: data.conversationId,
          roomName: data.roomName,
          callType: data.callType,
          peerId: data.callerId,
          peerName: data.callerName,
          peerAvatarUrl: data.callerAvatarUrl,
        });

        if (
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted' &&
          document.hidden
        ) {
          const n = new Notification(data.callerName, {
            body:
              data.callType === 'video'
                ? 'Incoming video call'
                : 'Incoming audio call',
            icon: '/app-icon.jpeg',
            tag: `call-${data.callId}`,
            requireInteraction: true,
          });
          n.onclick = () => {
            window.focus();
            n.close();
          };
        }
      })
      .on('broadcast', { event: 'call_answered' }, ({ payload }) => {
        const data = payload as {
          callId: string;
          answeredBy: string;
          deviceId?: string;
        };
        if (data.deviceId && data.deviceId === CLIENT_DEVICE_ID) {
          return;
        }
        const current = useCallStore.getState();
        // If caller is still in outgoing, move to connecting -> active
        if (
          current.status === 'outgoing' &&
          current.call?.callId === data.callId
        ) {
          playCallAcceptSfx();
          beginConnecting();
          markConnected();
          return;
        }
        // If another device of ours answered, stop ringing here
        if (
          current.status === 'incoming' &&
          current.call?.callId === data.callId &&
          data.answeredBy === userId
        ) {
          endCall('answered-elsewhere');
          resetCall();
        }
      })
      .on('broadcast', { event: 'call_ended' }, ({ payload }) => {
        const data = payload as { callId: string; status: string };
        const current = useCallStore.getState();
        if (current.call?.callId === data.callId) {
          playCallEndSfx();
          endCall(data.status);
          resetCall();
        }
        void queryClient.invalidateQueries({ queryKey: ['calls-history'] });
        void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      })
      .on('broadcast', { event: 'chat_notify' }, () => {
        playNotificationChime();
        void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      })
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [
    beginConnecting,
    client,
    endCall,
    markConnected,
    queryClient,
    receiveIncoming,
    resetCall,
    userId,
  ]);

  // Open ringing call when launched from a Web Push notification (?incomingCall=...)
  useEffect(() => {
    if (!userId || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const incomingCallId = params.get('incomingCall');
    if (!incomingCallId) return;

    void invokeAuthedApi<{ call: ActiveCallInfo }>('join-call', {
      callId: incomingCallId,
      action: 'getRinging',
    })
      .then((res) => {
        if (res.call) {
          receiveIncoming(res.call);
        }
      })
      .catch(() => {})
      .finally(() => {
        params.delete('incomingCall');
        const nextUrl =
          window.location.pathname +
          (params.toString() ? `?${params.toString()}` : '');
        window.history.replaceState({}, '', nextUrl);
      });
  }, [receiveIncoming, userId]);

  // 45-second ringing timeout -> mark as missed
  useEffect(() => {
    if (
      (status !== 'outgoing' && status !== 'incoming') ||
      !activeCall?.callId
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      void invokeAuthedApi<{ status: string }>('end-call', {
        callId: activeCall.callId,
        action: 'miss',
      })
        .then((res) => {
          if (res.status === 'missed') {
            endCall('missed');
            resetCall();
          } else if (res.status === 'active') {
            beginConnecting();
            markConnected();
          }
        })
        .catch(() => {});
    }, RING_TIMEOUT_MS);

    return () => window.clearTimeout(timer);
  }, [
    activeCall?.callId,
    beginConnecting,
    endCall,
    markConnected,
    resetCall,
    status,
  ]);
}
