import type { Participant } from 'livekit-client';
import { Hand, Mic, MicOff, Pin, Video, VideoOff, X } from 'lucide-react';
import type { RaisedHandEntry } from '../../core/meetings/layoutEngine';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';

interface MeetingPeoplePanelProps {
  participants: Participant[];
  raisedHands: RaisedHandEntry[];
  pinnedIdentity: string | null;
  onTogglePin: (identity: string) => void;
  onClose: () => void;
}

export function MeetingPeoplePanel({
  participants,
  raisedHands,
  pinnedIdentity,
  onTogglePin,
  onClose,
}: MeetingPeoplePanelProps) {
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

              <div className="flex items-center gap-1.5">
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
                  <Mic className="h-4 w-4 text-[var(--color-text-muted)]" />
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
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
