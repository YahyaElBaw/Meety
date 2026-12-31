import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { Video } from 'lucide-react';
import { strings } from '../../strings/en';
import { BrandLogo } from '../../ui/BrandLogo';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input } from '../../ui/Input';
import { getPublicConfig, getSupabaseClient } from '../auth/supabase';
import { ActiveCallView } from '../calls/ActiveCallView';

export function GuestMeetingPage() {
  const { slug } = useParams<{ slug: string }>();
  const config = getPublicConfig();
  const client = getSupabaseClient();

  const [guestName, setGuestName] = useState('');
  const [guestId, setGuestId] = useState<string | null>(null);
  const [meetingTitle, setMeetingTitle] = useState('');
  const [status, setStatus] = useState<'form' | 'waiting' | 'admitted' | 'rejected'>('form');
  const [token, setToken] = useState<string | null>(null);
  const [livekitUrl, setLivekitUrl] = useState<string>(config.livekitUrl);
  const [roomName, setRoomName] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const callGuestApi = async (body: Record<string, unknown>) => {
    const res = await fetch(`${config.supabaseUrl}/functions/v1/guest-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.supabasePublishableKey,
      },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(
        typeof data.error === 'string' ? data.error : 'Could not join meeting.',
      );
    }
    return data;
  };

  const handleEnter = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!slug || !guestName.trim()) return;
    setError(null);
    setSubmitting(true);

    try {
      const data = await callGuestApi({
        action: 'enter',
        slug,
        guestName: guestName.trim(),
      });
      setMeetingTitle(String(data.title ?? 'Meeting'));
      setGuestId(String(data.guestId));

      if (data.status === 'admitted' && typeof data.token === 'string') {
        setToken(data.token);
        setRoomName(String(data.roomName ?? ''));
        if (typeof data.url === 'string' && data.url) setLivekitUrl(data.url);
        setStatus('admitted');
      } else {
        setStatus('waiting');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join meeting.');
    } finally {
      setSubmitting(false);
    }
  };

  // Listen for host admission while in lobby
  useEffect(() => {
    if (status !== 'waiting' || !guestId || !slug) return;
    let active = true;

    const claimToken = async () => {
      try {
        const data = await callGuestApi({ action: 'claim', slug, guestId });
        if (!active) return;
        if (data.status === 'admitted' && typeof data.token === 'string') {
          setToken(data.token);
          setRoomName(String(data.roomName ?? ''));
          if (typeof data.url === 'string' && data.url) setLivekitUrl(data.url);
          setStatus('admitted');
        } else if (data.status === 'rejected') {
          setStatus('rejected');
        }
      } catch (err) {
        if (active && err instanceof Error && err.message.includes('declined')) {
          setStatus('rejected');
        }
      }
    };

    const channel = client?.channel(`user:guest-${guestId}`);
    channel
      ?.on('broadcast', { event: 'guest_admitted' }, () => {
        void claimToken();
      })
      .on('broadcast', { event: 'guest_rejected' }, () => {
        if (active) setStatus('rejected');
      })
      .subscribe();

    const pollId = window.setInterval(() => {
      void claimToken();
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      if (channel && client) void client.removeChannel(channel);
    };
  });

  if (status === 'admitted' && token && livekitUrl) {
    return (
      <ActiveCallView
        call={{
          callId: guestId ?? 'guest',
          conversationId: '',
          roomName,
          callType: 'video',
          peerId: 'host',
          peerName: meetingTitle,
          peerAvatarUrl: null,
        }}
        status="active"
        token={token}
        livekitUrl={livekitUrl}
        devices={{}}
        minimised={false}
        conversation={null}
        currentUserId={`guest-${guestId ?? '0'}`}
        currentUserName={guestName}
        onlineUsers={new Set()}
        onMinimiseChange={() => {}}
        onConnected={() => {}}
        onReconnecting={() => {}}
        onReconnected={() => {}}
        onEnd={() => {
          setToken(null);
          setStatus('form');
        }}
      />
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center p-4">
      <Card className="w-full max-w-md space-y-4 p-6">
        <BrandLogo variant="wordmark" />

        {status === 'form' ? (
          <form onSubmit={handleEnter} className="space-y-4">
            <h1 className="text-[22px] font-semibold">
              {strings.meetings.guestTitle}
            </h1>
            <Input
              label={strings.meetings.guestNameLabel}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder={strings.meetings.guestNamePlaceholder}
              required
            />
            {error ? (
              <p role="alert" className="text-[14px] text-[var(--color-red)]">
                {error}
              </p>
            ) : null}
            <Button type="submit" disabled={submitting} className="w-full">
              <Video className="h-4 w-4" aria-hidden="true" />
              <span>{strings.meetings.guestJoinButton}</span>
            </Button>
          </form>
        ) : status === 'waiting' ? (
          <div className="space-y-2 py-4 text-center">
            <h1 className="text-[20px] font-semibold">{meetingTitle}</h1>
            <p className="text-[15px] text-[var(--color-text-muted)]">
              {strings.meetings.waitingInLobby}
            </p>
          </div>
        ) : (
          <p role="alert" className="py-4 text-center text-[15px] text-[var(--color-red)]">
            {strings.meetings.rejectedMessage}
          </p>
        )}
      </Card>
    </div>
  );
}
