import { useEffect, useState, type FormEvent } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Copy,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Video,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { normalizeMeetingCodeInput } from '../../core/meetings/meetingCode';
import {
  buildIcsContent,
  formatMeetingTimeForZone,
} from '../../core/meetings/scheduling';
import { strings } from '../../strings/en';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { Skeleton } from '../../ui/Skeleton';
import { invokeAuthedApi } from '../auth/supabase';
import { CallsHistoryView } from '../calls/CallsHistoryView';
import {
  ScheduleMeetingModal,
  type EditableMeeting,
} from './ScheduleMeetingModal';

interface MeetingItem extends EditableMeeting {
  roomName: string;
  hostId?: string;
  status?: string;
  endedAt?: string | null;
}

interface WaitingGuest {
  _id: string;
  meetingId: string;
  guestName: string;
}

interface MeetHomeViewProps {
  currentUserId: string;
  onJoinMeetingAsHost: (params: {
    meetingId: string;
    title: string;
    roomName: string;
    token: string;
    url: string | null;
  }) => void;
  onCallBack: (item: {
    conversationId: string;
    type: 'audio' | 'video';
    peer: { id: string; displayName: string; avatarUrl: string | null };
  }) => void;
}

export function MeetHomeView({
  currentUserId,
  onJoinMeetingAsHost,
  onCallBack,
}: MeetHomeViewProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const viewerTz =
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<EditableMeeting | null>(
    null,
  );

  const meetingsQuery = useQuery<{
    today: MeetingItem[];
    upcoming: MeetingItem[];
    recent: MeetingItem[];
    waitingGuests: WaitingGuest[];
  }>({
    queryKey: ['meetings'],
    queryFn: () => invokeAuthedApi('meetings-api', { action: 'list' }),
    refetchInterval: 5000,
  });

  // Trigger 10-minute meeting reminders while active
  useEffect(() => {
    const id = window.setInterval(() => {
      void invokeAuthedApi('meetings-api', { action: 'sendReminders' }).catch(
        () => {},
      );
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const startInstantMutation = useMutation({
    mutationFn: () =>
      invokeAuthedApi<{
        meeting: MeetingItem;
        token: string;
        url: string | null;
      }>('meetings-api', {
        action: 'create',
        title: 'Instant meeting',
        lobbyEnabled: true,
        instant: true,
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      onJoinMeetingAsHost({
        meetingId: res.meeting._id,
        title: res.meeting.title,
        roomName: res.meeting.roomName,
        token: res.token,
        url: res.url,
      });
    },
  });

  const joinAsHostMutation = useMutation({
    mutationFn: (meetingId: string) =>
      invokeAuthedApi<{
        meeting: MeetingItem;
        token: string;
        url: string | null;
      }>('meetings-api', { action: 'joinAsHost', meetingId }),
    onSuccess: (res) => {
      onJoinMeetingAsHost({
        meetingId: res.meeting._id,
        title: res.meeting.title,
        roomName: res.meeting.roomName,
        token: res.token,
        url: res.url,
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (meetingId: string) =>
      invokeAuthedApi('meetings-api', { action: 'cancel', meetingId }),
    onSuccess: () => {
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

  const handleJoinCode = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const normalized = normalizeMeetingCodeInput(codeInput);
    if (!normalized) {
      setCodeError(strings.meetings.invalidCodeError);
      return;
    }
    setCodeError(null);
    navigate(`/m/${normalized}`);
  };

  const handleCopy = async (m: MeetingItem) => {
    const code = m.code ?? m.slug;
    const url = `${window.location.origin}/m/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(m._id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleDownloadIcs = (m: MeetingItem) => {
    const code = m.code ?? m.slug;
    const startUtc = m.startsAt ?? new Date().toISOString();
    const endUtc =
      m.endsAt ??
      new Date(new Date(startUtc).getTime() + 30 * 60_000).toISOString();
    const ics = buildIcsContent({
      uid: m._id,
      title: m.title,
      description: m.description,
      startsAtUtc: startUtc,
      endsAtUtc: endUtc,
      url: `${window.location.origin}/m/${code}`,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${code}.ics`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const today = meetingsQuery.data?.today ?? [];
  const upcoming = meetingsQuery.data?.upcoming ?? [];
  const recent = meetingsQuery.data?.recent ?? [];
  const waitingGuests = meetingsQuery.data?.waitingGuests ?? [];

  const hasAnyMeetings =
    today.length > 0 || upcoming.length > 0 || recent.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-semibold tracking-tight">
          {strings.meetings.title}
        </h1>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button type="button" disabled={startInstantMutation.isPending}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{strings.meetings.newMeeting}</span>
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-50 min-w-[200px] rounded-[14px] bg-[var(--color-surface)] p-2 text-[var(--color-text)] shadow-xl"
            >
              <DropdownMenu.Item
                onSelect={() => startInstantMutation.mutate()}
                className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-[15px] font-medium outline-none hover:bg-[var(--color-surface-subtle)]"
              >
                <Video className="h-4 w-4 text-[var(--color-cobalt)]" />
                <span>{strings.meetings.startNow}</span>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => {
                  setEditingMeeting(null);
                  setScheduleOpen(true);
                }}
                className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-[15px] font-medium outline-none hover:bg-[var(--color-surface-subtle)]"
              >
                <Calendar className="h-4 w-4 text-[var(--color-cobalt)]" />
                <span>{strings.meetings.scheduleOption}</span>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {/* Enter a code or link */}
      <Card>
        <form onSubmit={handleJoinCode} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value);
              if (codeError) setCodeError(null);
            }}
            placeholder={strings.meetings.enterCodePlaceholder}
            aria-label={strings.meetings.enterCodePlaceholder}
            className="min-h-[44px] flex-1 rounded-[14px] bg-[var(--color-surface-subtle)] px-3.5 py-2 text-[16px] text-[var(--color-text)] placeholder:text-[var(--color-text-muted)]"
          />
          <Button type="submit" variant="secondary">
            {strings.meetings.joinButton}
          </Button>
        </form>
        {codeError ? (
          <p role="alert" className="mt-2 text-[13px] text-[var(--color-red)]">
            {codeError}
          </p>
        ) : null}
      </Card>

      {waitingGuests.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-[15px] font-semibold">
            {strings.meetings.lobbyTitle}
          </h2>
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

      {meetingsQuery.isLoading ? (
        <Card className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </Card>
      ) : !hasAnyMeetings ? (
        <EmptyState
          icon={<Video className="h-6 w-6" aria-hidden="true" />}
          title={strings.meetings.title}
          description={strings.meetings.emptyState}
          action={
            <Button
              type="button"
              onClick={() => startInstantMutation.mutate()}
              disabled={startInstantMutation.isPending}
            >
              {strings.meetings.startNow}
            </Button>
          }
        />
      ) : (
        <>
          {today.length > 0 ? (
            <MeetingSection
              title={strings.meetings.todayTitle}
              items={today}
              viewerTz={viewerTz}
              currentUserId={currentUserId}
              copiedId={copiedId}
              onCopy={(m) => void handleCopy(m)}
              onDownloadIcs={handleDownloadIcs}
              onEdit={(m) => {
                setEditingMeeting(m);
                setScheduleOpen(true);
              }}
              onCancel={(id) => cancelMutation.mutate(id)}
              onStart={(m) => {
                if (m.hostId === currentUserId) {
                  joinAsHostMutation.mutate(m._id);
                } else {
                  navigate(`/m/${m.code ?? m.slug}`);
                }
              }}
            />
          ) : null}

          {upcoming.length > 0 ? (
            <MeetingSection
              title={strings.meetings.upcomingTitle}
              items={upcoming}
              viewerTz={viewerTz}
              currentUserId={currentUserId}
              copiedId={copiedId}
              onCopy={(m) => void handleCopy(m)}
              onDownloadIcs={handleDownloadIcs}
              onEdit={(m) => {
                setEditingMeeting(m);
                setScheduleOpen(true);
              }}
              onCancel={(id) => cancelMutation.mutate(id)}
              onStart={(m) => {
                if (m.hostId === currentUserId) {
                  joinAsHostMutation.mutate(m._id);
                } else {
                  navigate(`/m/${m.code ?? m.slug}`);
                }
              }}
            />
          ) : null}

          {recent.length > 0 ? (
            <Card className="flex flex-col gap-2">
              <h2 className="text-[15px] font-semibold">
                {strings.meetings.recentTitle}
              </h2>
              {recent.map((m) => (
                <div
                  key={m._id}
                  className="flex items-center justify-between gap-2 rounded-[14px] px-2 py-2 hover:bg-[var(--color-surface-subtle)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium">{m.title}</p>
                    {m.status === 'cancelled' ? (
                      <p className="text-[12px] text-[var(--color-red)]">
                        {strings.calls.cancelledLabel}
                      </p>
                    ) : null}
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => joinAsHostMutation.mutate(m._id)}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>{strings.meetings.meetAgain}</span>
                  </Button>
                </div>
              ))}
            </Card>
          ) : null}
        </>
      )}

      <CallsHistoryView currentUserId={currentUserId} onCallBack={onCallBack} />

      <ScheduleMeetingModal
        key={editingMeeting?._id ?? 'new'}
        open={scheduleOpen}
        editingMeeting={editingMeeting}
        onClose={() => {
          setScheduleOpen(false);
          setEditingMeeting(null);
        }}
      />
    </div>
  );
}

function MeetingSection({
  title,
  items,
  viewerTz,
  currentUserId,
  copiedId,
  onCopy,
  onDownloadIcs,
  onEdit,
  onCancel,
  onStart,
}: {
  title: string;
  items: MeetingItem[];
  viewerTz: string;
  currentUserId: string;
  copiedId: string | null;
  onCopy: (item: MeetingItem) => void;
  onDownloadIcs: (item: MeetingItem) => void;
  onEdit: (item: MeetingItem) => void;
  onCancel: (meetingId: string) => void;
  onStart: (item: MeetingItem) => void;
}) {
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {items.map((m) => {
        const code = m.code ?? m.slug;
        const startMs = m.startsAt ? new Date(m.startsAt).getTime() : 0;
        const isSoon =
          startMs > 0 && startMs - Date.now() <= 10 * 60 * 1000;
        const isHost = !m.hostId || m.hostId === currentUserId;

        return (
          <div
            key={m._id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] px-2 py-2 hover:bg-[var(--color-surface-subtle)]"
          >
            <div className="min-w-0">
              <p className="truncate text-[15px] font-medium">{m.title}</p>
              <p className="text-[12px] text-[var(--color-text-muted)]">
                {code}
                {m.startsAt
                  ? ` · ${formatMeetingTimeForZone(m.startsAt, viewerTz)}`
                  : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                variant="secondary"
                onClick={() => onCopy(m)}
                aria-label={strings.meetings.copyLink}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {copiedId === m._id
                    ? strings.meetings.linkCopied
                    : strings.meetings.copyLink}
                </span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => onDownloadIcs(m)}
                aria-label="Download .ics"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
              </Button>
              {isHost ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onEdit(m)}
                    aria-label="Edit meeting"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onCancel(m._id)}
                    aria-label="Cancel meeting"
                  >
                    <Trash2 className="h-4 w-4 text-[var(--color-red)]" aria-hidden="true" />
                  </Button>
                </>
              ) : null}
              <Button
                type="button"
                variant={isSoon ? 'primary' : 'secondary'}
                onClick={() => onStart(m)}
              >
                <Video className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isHost
                    ? strings.meetings.joinHost
                    : strings.meetings.joinButton}
                </span>
              </Button>
            </div>
          </div>
        );
      })}
    </Card>
  );
}
