import { useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Copy, Download, Share2, X } from 'lucide-react';
import type { ContactsListResponse } from '../../core/chatTypes';
import {
  buildIcsContent,
  zonedDateTimeToUtcIso,
} from '../../core/meetings/scheduling';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { invokeAuthedApi } from '../auth/supabase';

export interface EditableMeeting {
  _id: string;
  code?: string;
  slug: string;
  title: string;
  description?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  timeZone?: string | null;
  lobbyEnabled?: boolean;
  invitedUserIds?: string[];
}

interface ScheduleMeetingModalProps {
  open: boolean;
  editingMeeting: EditableMeeting | null;
  onClose: () => void;
}

const COMMON_TIMEZONES = [
  'Africa/Tunis',
  'Europe/Paris',
  'Europe/London',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Asia/Dubai',
  'Asia/Tokyo',
];

export function ScheduleMeetingModal({
  open,
  editingMeeting,
  onClose,
}: ScheduleMeetingModalProps) {
  const queryClient = useQueryClient();
  const browserTz =
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Tunis';
  const tzOptions = Array.from(new Set([browserTz, ...COMMON_TIMEZONES]));

  const defaultDate = new Date(Date.now() + 3600_000)
    .toISOString()
    .slice(0, 10);

  const [title, setTitle] = useState(editingMeeting?.title ?? '');
  const [date, setDate] = useState(
    editingMeeting?.startsAt
      ? editingMeeting.startsAt.slice(0, 10)
      : defaultDate,
  );
  const [time, setTime] = useState('14:00');
  const [durationMin, setDurationMin] = useState(30);
  const [timeZone, setTimeZone] = useState(
    editingMeeting?.timeZone || browserTz,
  );
  const [description, setDescription] = useState(
    editingMeeting?.description ?? '',
  );
  const [lobbyEnabled, setLobbyEnabled] = useState(
    editingMeeting?.lobbyEnabled ?? true,
  );
  const [invitedIds, setInvitedIds] = useState<string[]>(
    editingMeeting?.invitedUserIds ?? [],
  );
  const [savedMeeting, setSavedMeeting] = useState<{
    id: string;
    code: string;
    title: string;
    description: string;
    startsAtUtc: string;
    endsAtUtc: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const contactsQuery = useQuery<ContactsListResponse>({
    queryKey: ['contacts'],
    enabled: open,
    queryFn: () => invokeAuthedApi('contacts-api', { action: 'list' }),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const startsAtUtc = zonedDateTimeToUtcIso(date, time, timeZone);
      const endsAtUtc = new Date(
        new Date(startsAtUtc).getTime() + durationMin * 60_000,
      ).toISOString();

      if (editingMeeting) {
        await invokeAuthedApi('meetings-api', {
          action: 'update',
          meetingId: editingMeeting._id,
          title: title.trim(),
          description: description.trim() || undefined,
          startsAt: startsAtUtc,
          endsAt: endsAtUtc,
          timeZone,
          lobbyEnabled,
          invitedUserIds: invitedIds,
        });
        return {
          id: editingMeeting._id,
          code: editingMeeting.code ?? editingMeeting.slug,
          title: title.trim(),
          description: description.trim(),
          startsAtUtc,
          endsAtUtc,
        };
      }

      const res = await invokeAuthedApi<{
        meeting: { _id: string; code: string; slug: string };
      }>('meetings-api', {
        action: 'create',
        title: title.trim(),
        description: description.trim() || undefined,
        startsAt: startsAtUtc,
        endsAt: endsAtUtc,
        timeZone,
        lobbyEnabled,
        invitedUserIds: invitedIds,
        instant: false,
      });

      return {
        id: res.meeting._id,
        code: res.meeting.code ?? res.meeting.slug,
        title: title.trim(),
        description: description.trim(),
        startsAtUtc,
        endsAtUtc,
      };
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      setSavedMeeting(result);
    },
  });

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!title.trim()) return;
    saveMutation.mutate();
  };

  const handleDownloadIcs = () => {
    if (!savedMeeting) return;
    const url = `${window.location.origin}/m/${savedMeeting.code}`;
    const ics = buildIcsContent({
      uid: savedMeeting.id,
      title: savedMeeting.title,
      description: savedMeeting.description,
      startsAtUtc: savedMeeting.startsAtUtc,
      endsAtUtc: savedMeeting.endsAtUtc,
      url,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${savedMeeting.code}.ics`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleShare = async () => {
    if (!savedMeeting || typeof navigator.share !== 'function') return;
    const url = `${window.location.origin}/m/${savedMeeting.code}`;
    await navigator
      .share({
        title: savedMeeting.title,
        text: `Join ${savedMeeting.title} on Meety`,
        url,
      })
      .catch(() => {});
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setSavedMeeting(null);
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/55" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[14px] bg-[var(--color-surface)] p-5 text-[var(--color-text)] shadow-xl">
          <div className="flex items-center justify-between">
            <Dialog.Title className="flex items-center gap-2 text-[17px] font-semibold">
              <Calendar className="h-4 w-4 text-[var(--color-cobalt)]" />
              <span>{strings.meetings.scheduleOption}</span>
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={strings.common.cancel}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--color-surface-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          {savedMeeting ? (
            <div className="mt-4 space-y-4">
              <p className="text-[15px] font-medium">{savedMeeting.title}</p>
              <p className="text-[13px] text-[var(--color-text-muted)]">
                /m/{savedMeeting.code}
              </p>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      `${window.location.origin}/m/${savedMeeting.code}`,
                    );
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  <Copy className="h-4 w-4" />
                  <span>
                    {copied
                      ? strings.meetings.linkCopied
                      : strings.meetings.copyLink}
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleDownloadIcs}
                >
                  <Download className="h-4 w-4" />
                  <span>.ics</span>
                </Button>

                {typeof navigator !== 'undefined' &&
                typeof navigator.share === 'function' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void handleShare()}
                  >
                    <Share2 className="h-4 w-4" />
                    <span>Share</span>
                  </Button>
                ) : null}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
              <Input
                label="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={strings.meetings.createPlaceholder}
                required
              />

              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
                <Input
                  label="Start time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-medium">Duration</span>
                  <select
                    value={durationMin}
                    onChange={(e) => setDurationMin(Number(e.target.value))}
                    className="min-h-[44px] rounded-[14px] bg-[var(--color-surface-subtle)] px-3 text-[16px]"
                  >
                    <option value={15}>15 min</option>
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                    <option value={60}>60 min</option>
                    <option value={90}>90 min</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-medium">Time zone</span>
                  <select
                    value={timeZone}
                    onChange={(e) => setTimeZone(e.target.value)}
                    className="min-h-[44px] rounded-[14px] bg-[var(--color-surface-subtle)] px-3 text-[16px]"
                  >
                    {tzOptions.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <Input
                label="Description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Agenda or notes"
              />

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-[14px] bg-[var(--color-surface-subtle)] px-3.5 text-[14px]">
                <span>Lobby enabled</span>
                <input
                  type="checkbox"
                  checked={lobbyEnabled}
                  onChange={(e) => setLobbyEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#2B4BF2]"
                />
              </label>

              {(contactsQuery.data?.accepted.length ?? 0) > 0 ? (
                <div className="max-h-36 space-y-1 overflow-y-auto rounded-[14px] bg-[var(--color-surface-subtle)] p-2">
                  <span className="px-1 text-[12px] font-medium text-[var(--color-text-muted)]">
                    Invite contacts
                  </span>
                  {contactsQuery.data?.accepted.map((c) => {
                    const checked = invitedIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-[10px] px-2 hover:bg-[var(--color-surface)]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setInvitedIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== c.id)
                                : [...prev, c.id],
                            )
                          }
                          className="h-4 w-4 accent-[#2B4BF2]"
                        />
                        <Avatar src={c.avatarUrl} name={c.displayName} size="sm" />
                        <span className="truncate text-[14px]">{c.displayName}</span>
                      </label>
                    );
                  })}
                </div>
              ) : null}

              <div className="mt-2 flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={onClose}>
                  {strings.common.cancel}
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {strings.common.save}
                </Button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
