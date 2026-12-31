import { ControlBar } from './ControlBar';
import { ParticipantTile } from './ParticipantTile';
import type { SceneTimelineState } from './useSceneTimeline';

interface PhoneSceneProps {
  timeline: SceneTimelineState;
  className?: string;
}

export function PhoneScene({ timeline, className = '' }: PhoneSceneProps) {
  const mainName =
    timeline.speaker === 'omar'
      ? 'Omar'
      : timeline.speaker === 'sami'
        ? 'Sami'
        : 'Lina';

  return (
    <div
      className={`relative flex aspect-[9/16] w-[176px] flex-col justify-between overflow-hidden rounded-[24px] border-4 border-[#1C2444] bg-[#131A33] p-2.5 text-[#E9EDFB] ${className}`}
      style={{ boxShadow: 'var(--shadow-welcome-elevated)' }}
    >
      {/* Top status bar */}
      <div className="flex items-center justify-between px-1 text-[11px] text-[#AEB8DC]">
        <span className="truncate font-medium text-[#E9EDFB]">
          Weekly planning
        </span>
        <span className="tabular-nums">14:22</span>
      </div>

      {/* Main full-size participant + corner self tile */}
      <div className="relative my-2 min-h-0 flex-1">
        <ParticipantTile
          name={mainName}
          person={timeline.speaker}
          speaking
          voiceLevel={timeline.voiceLevel}
          className="h-full w-full"
        />
        <div className="absolute bottom-2 right-2 w-[72px]">
          <ParticipantTile
            name="Maya"
            person="maya"
            speaking={false}
            compact
          />
        </div>
      </div>

      <ControlBar compact />
    </div>
  );
}
