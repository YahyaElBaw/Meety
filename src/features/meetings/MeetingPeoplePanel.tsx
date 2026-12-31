import { useEffect, useState } from 'react';
import type { Participant } from 'livekit-client';
import {
  Hand,
  Lock,
  Mic,
  MicOff,
  Pin,
  Shield,
  UserMinus,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type { RaisedHandEntry } from '../../core/meetings/layoutEngine';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { invokeAuthedApi } from '../auth/supabase';

interface WaitingGuest {
  _id: string;
  guestName: string;
}

interface MeetingPeoplePanelProps {
  meetingId: string | null;
  isHost: boolean;
  participants: Participant[];
  raisedHands: RaisedHandEntry[];
  pinnedIdentity: string | null;
  onTogglePin: (identity: string) => void;
  onEndForEveryone?: () => void;
  onClose: () => void;
}

export function MeetingPeoplePanel({
  meetingId,
  isHost,
  participants,
  raisedHands,
  pinnedIdentity,
  onTogglePin,
  onEndForEveryone,
  onClose,
}: MeetingPeoplePanelProps) {
  const [locked, setLocked] = useState(false);
  const [sharePolicy, setSharePolicy] = useState<'everyone' | 'host'>('everyone');
  const [waitingGuests, setWaitingGuests] = useState<WaitingGuest[]>([]);

  useEffect(() => {
    if (!meetingId || !isHost) return;
    let active = true;

    const load = async () => {
      try {
        const res = await invokeAuthedApi<{
          locked: boolean;
          sharePolicy: 'everyone' | 'host';
          waitingGuests: WaitingGuest[];
        }>('host-action', { action: 'state', meetingId });
        if (!active) return;
        setLocked(res.locked);
        setSharePolicy(res.sharePolicy);
        setWaitingGuests(res.waitingGuests);
      } catch {
        // Ignore if not host/co-host
      }
    };

    void load();
    const id = window.setInterval(() => void load(), 4000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [isHost, meetingId]);

  const runHostAction = async (payload: Record<string, unknown>) => {
    if (!meetingId) return;
    await invokeAuthedApi('host-action', { meetingId, ...payload }).catch(
      () => {},
    );
  };

  return (
    <div className="flex h-full flex-col bg-[var(--color-surface)] text-[var(--color-text)]">
      <div className="flex items-center justify-between border-b border-[var(--color-surface-subtle)] px-4 py-3">
        <h2 className="text-[16px] font-semibold">
          {strings.calls.peopleButton} ({participants.length})
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={strings.common.cancel}
          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--color-surface-subtle)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {isHost && meetingId ? (
        <div className="space-y-2 border-b border-[var(--color-surface-subtle)] p-3 text-[13px]">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => void runHostAction({ action: 'muteAll' })}
              className="px-3 py-1.5 text-[13px]"
            >
              <MicOff className="h-3.5 w-3.5" />
              <span>{strings.calls.muteAll}</span>
            </Button>

            <Button
              type="button"
              variant={locked ? 'primary' : 'secondary'}
              onClick={() => {
                const next = !locked;
                setLocked(next);
                void runHostAction({ action: 'setLocked', locked: next });
              }}
              className="px-3 py-1.5 text-[13px]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{strings.calls.lockMeeting}</span>
            </Button>
          </div>

          <label className="flex items-center justify-between gap-2">
            <span className="text-[var(--color-text-muted)]">
              {strings.calls.sharePolicyLabel}
            </span>
            <select
              value={sharePolicy}
              onChange={(e) => {
                const next = e.target.value as 'everyone' | 'host';
                setSharePolicy(next);
                void runHostAction({
                  action: 'setSharePolicy',
                  sharePolicy: next,
                });
              }}
              className="min-h-[36px] rounded-[10px] bg-[var(--color-surface-subtle)] px-2 text-[13px]"
            >
              <option value="everyone">{strings.calls.shareEveryone}</option>
              <option value="host">{strings.calls.shareHostOnly}</option>
            </select>
          </label>

          {onEndForEveryone ? (
            <Button
              type="button"
              variant="danger"
              onClick={onEndForEveryone}
              className="w-full py-1.5 text-[13px]"
            >
              {strings.calls.endForEveryone}
            </Button>
          ) : null}
        </div>
      ) : null}

      {isHost && waitingGuests.length > 0 ? (
        <div className="space-y-2 border-b border-[var(--color-surface-subtle)] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[var(--color-text-muted)]">
              {strings.meetings.lobbyTitle} ({waitingGuests.length})
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setWaitingGuests([]);
                  void runHostAction({ action: 'admitAll', admit: true });
                }}
                className="text-[12px] font-medium text-[var(--color-cobalt)] hover:underline"
              >
                {strings.calls.admitAll}
              </button>
              <button
                type="button"
                onClick={() => {
                  setWaitingGuests([]);
                  void runHostAction({ action: 'admitAll', admit: false });
                }}
                className="text-[12px] font-medium text-[var(--color-red)] hover:underline"
              >
                {strings.calls.refuseAll}
              </button>
            </div>
          </div>

          {waitingGuests.map((g) => (
            <div
              key={g._id}
              className="flex items-center justify-between gap-2 text-[14px]"
            >
              <span className="truncate">{g.guestName}</span>
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  onClick={() => {
                    setWaitingGuests((prev) =>
                      prev.filter((x) => x._id !== g._id),
                    );
                    void runHostAction({
                      action: 'admitOne',
                      guestId: g._id,
                      admit: true,
                    });
                  }}
                  className="px-2.5 py-1 text-[12px]"
                >
                  {strings.meetings.admit}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setWaitingGuests((prev) =>
                      prev.filter((x) => x._id !== g._id),
                    );
                    void runHostAction({
                      action: 'admitOne',
                      guestId: g._id,
                      admit: false,
                    });
                  }}
                  className="px-2.5 py-1 text-[12px]"
                >
                  {strings.meetings.reject}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {raisedHands.length > 0 ? (
        <div className="border-b border-[var(--color-surface-subtle)] px-4 py-2.5">
          <p className="text-[12px] font-medium text-[var(--color-text-muted)]">
            {strings.calls.raiseHand} ({raisedHands.length})
          </p>
          <ol className="mt-1 space-y-1 text-[13px]">
            {raisedHands.map((entry, idx) => (
              <li key={entry.identity} className="flex items-center gap-2">
                <span className="font-semibold text-[var(--color-cobalt)]">
                  #{idx + 1}
                </span>
                <span className="truncate">{entry.name}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <div className="flex-1 space-y-1 overflow-y-auto p-3">
        {participants.map((p) => {
          const name = p.isLocal
            ? `${p.name || p.identity} (${strings.calls.youLabel})`
            : p.name || p.identity;
          const handOrder = raisedHands.findIndex(
            (h) => h.identity === p.identity,
          );
          const isPinned = pinnedIdentity === p.identity;

          return (
            <div
              key={p.sid}
              className="flex min-h-[48px] items-center justify-between gap-2 rounded-[14px] px-2.5 py-1.5 hover:bg-[var(--color-surface-subtle)]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar src={null} name={p.name || p.identity} size="sm" />
                <span className="truncate text-[14px] font-medium">{name}</span>
              </div>

              <div className="flex items-center gap-1">
                {handOrder >= 0 ? (
                  <span
                    title={`#${handOrder + 1}`}
                    className="inline-flex items-center gap-0.5 rounded-full bg-[var(--color-cobalt)] px-1.5 py-0.5 text-[11px] font-semibold text-white"
                  >
                    <Hand className="h-3 w-3" />
                    <span>{handOrder + 1}</span>
                  </span>
                ) : null}

                {p.isMicrophoneEnabled ? (
                  isHost && meetingId && !p.isLocal ? (
                    <button
                      type="button"
                      onClick={() =>
                        void runHostAction({
                          action: 'muteOne',
                          identity: p.identity,
                        })
                      }
                      aria-label={strings.calls.micOn}
                      title={strings.calls.micOn}
                      className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--color-surface)]"
                    >
                      <Mic className="h-4 w-4 text-[var(--color-text-muted)]" />
                    </button>
                  ) : (
                    <Mic className="h-4 w-4 text-[var(--color-text-muted)]" />
                  )
                ) : isHost && meetingId && !p.isLocal ? (
                  <button
                    type="button"
                    onClick={() =>
                      void runHostAction({
                        action: 'askUnmute',
                        identity: p.identity,
                      })
                    }
                    aria-label={strings.calls.askUnmute}
                    title={strings.calls.askUnmute}
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--color-surface)]"
                  >
                    <MicOff className="h-4 w-4 text-[var(--color-red)]" />
                  </button>
                ) : (
                  <MicOff className="h-4 w-4 text-[var(--color-red)]" />
                )}

                {p.isCameraEnabled ? (
                  <Video className="h-4 w-4 text-[var(--color-text-muted)]" />
                ) : (
                  <VideoOff className="h-4 w-4 text-[var(--color-text-muted)]" />
                )}

                <button
                  type="button"
                  onClick={() => onTogglePin(p.identity)}
                  aria-label={
                    isPinned ? strings.calls.unpinLabel : strings.calls.pinLabel
                  }
                  title={
                    isPinned ? strings.calls.unpinLabel : strings.calls.pinLabel
                  }
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${
                    isPinned
                      ? 'bg-[var(--color-cobalt)] text-white'
                      : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]'
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>

                {isHost && meetingId && !p.isLocal ? (
                  <>
                    {!p.identity.startsWith('guest-') ? (
                      <button
                        type="button"
                        onClick={() =>
                          void runHostAction({
                            action: 'setCohost',
                            userId: p.identity,
                          })
                        }
                        aria-label={strings.calls.makeCohost}
                        title={strings.calls.makeCohost}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]"
                      >
                        <Shield className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        void runHostAction({
                          action: 'remove',
                          identity: p.identity,
                        })
                      }
                      aria-label={strings.calls.removeParticipant}
                      title={strings.calls.removeParticipant}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-red)] hover:bg-[var(--color-surface)]"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
