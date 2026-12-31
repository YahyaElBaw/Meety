import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Link2, Video } from 'lucide-react';
import { strings } from '../../strings/en';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input } from '../../ui/Input';
import { invokeAuthedApi } from '../auth/supabase';

interface MeetingItem {
  _id: string;
  slug: string;
  title: string;
  roomName: string;
}

interface WaitingGuest {
  _id: string;
  meetingId: string;
  guestName: string;
}

interface MeetingsPanelProps {
  onJoinAsHost: (params: {
    meetingId: string;
    title: string;
    roomName: string;
    token: string;
    url: string | null;
  }) => void;
}

export function MeetingsPanel({ onJoinAsHost }: MeetingsPanelProps) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const meetingsQuery = useQuery<{
    meetings: MeetingItem[];
    waitingGuests: WaitingGuest[];
  }>({
    queryKey: ['meetings'],
    queryFn: () => invokeAuthedApi('meetings-api', { action: 'list' }),
    refetchInterval: 5000,
  });

  const createMutation = useMutation({
    mutationFn: (meetingTitle: string) =>
      invokeAuthedApi('meetings-api', {
        action: 'create',
        title: meetingTitle,
        lobbyEnabled: true,
      }),
    onSuccess: () => {
      setTitle('');
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
    },
  });

  const admitMutation = useMutation({
    mutationFn: (params: { guestId: string; admit: boolean }) =>
      invokeAuthedApi('meetings-api', { action: 'admitGuest', ...params }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
    },
  });

  const joinMutation = useMutation({
    mutationFn: (meetingId: string) =>
      invokeAuthedApi<{
        meeting: MeetingItem;
        token: string;
        url: string | null;
      }>('meetings-api', { action: 'joinAsHost', meetingId }),
    onSuccess: (res) => {
      onJoinAsHost({
        meetingId: res.meeting._id,
        title: res.meeting.title,
        roomName: res.meeting.roomName,
        token: res.token,
        url: res.url,
      });
    },
  });

  const handleCreate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!title.trim()) return;
    createMutation.mutate(title.trim());
  };

  const handleCopy = async (m: MeetingItem) => {
    const url = `${window.location.origin}/meet/${m.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(m._id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore
    }
  };

  const meetings = meetingsQuery.data?.meetings ?? [];
  const waitingGuests = meetingsQuery.data?.waitingGuests ?? [];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pt-4">
      <h2 className="text-[17px] font-semibold">{strings.meetings.title}</h2>

      <Card>
        <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label={strings.meetings.title}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={strings.meetings.createPlaceholder}
            />
          </div>
          <Button type="submit" disabled={createMutation.isPending}>
            <Link2 className="h-4 w-4" aria-hidden="true" />
            <span>{strings.meetings.createButton}</span>
          </Button>
        </form>
      </Card>

      {waitingGuests.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <h3 className="text-[15px] font-semibold">
            {strings.meetings.lobbyTitle}
          </h3>
          {waitingGuests.map((g) => (
            <div key={g._id} className="flex items-center justify-between gap-2">
              <span className="text-[15px]">{g.guestName}</span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  onClick={() =>
                    admitMutation.mutate({ guestId: g._id, admit: true })
                  }
                >
                  {strings.meetings.admit}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    admitMutation.mutate({ guestId: g._id, admit: false })
                  }
                >
                  {strings.meetings.reject}
                </Button>
              </div>
            </div>
          ))}
        </Card>
      ) : null}

      {meetings.length > 0 ? (
        <Card className="flex flex-col gap-2">
          {meetings.map((m) => (
            <div
              key={m._id}
              className="flex items-center justify-between gap-2 rounded-[14px] px-2 py-2 hover:bg-[var(--color-surface-subtle)]"
            >
              <span className="truncate text-[15px] font-medium">{m.title}</span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void handleCopy(m)}
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {copiedId === m._id
                      ? strings.meetings.linkCopied
                      : strings.meetings.copyLink}
                  </span>
                </Button>
                <Button
                  type="button"
                  onClick={() => joinMutation.mutate(m._id)}
                >
                  <Video className="h-4 w-4" aria-hidden="true" />
                  <span>{strings.meetings.joinHost}</span>
                </Button>
              </div>
            </div>
          ))}
        </Card>
      ) : null}
    </div>
  );
}
