import { ChatNote } from './ChatNote';
import { ControlBar } from './ControlBar';
import { ParticipantTile } from './ParticipantTile';
import type { SceneTimelineState } from './useSceneTimeline';
import { SharedScreen } from './SharedScreen';

interface DesktopSceneProps {
  timeline: SceneTimelineState;
  className?: string;
  elevated?: boolean;
}

export function DesktopScene({
  timeline,
  className = '',
  elevated = false,
}: DesktopSceneProps) {
  return (
    <div
      className={`relative flex w-full flex-col justify-between overflow-hidden rounded-[24px] bg-[#131A33] p-3.5 text-[#E9EDFB] sm:aspect-[16/10] sm:p-4 ${className}`}
      style={
        elevated
          ? { boxShadow: 'var(--shadow-welcome-elevated)' }
          : undefined
      }
    >
      {/* Top bar */}
      <div className="flex items-center justify-between px-1 text-[13px] leading-[18px]">
        <div className="flex items-center gap-2 font-medium text-[#E9EDFB]">
          <span className="h-2 w-2 rounded-full bg-[#17A673]" />
          <span>Weekly planning</span>
        </div>
        <span className="tabular-nums text-[#AEB8DC]">14:22</span>
      </div>

      {/* Stage body: ~72% shared screen, 3 participant tiles in side column on sm+ (3-col row on phone) */}
      <div className="my-3 grid min-h-0 flex-1 grid-cols-1 gap-2.5 sm:grid-cols-12 sm:gap-3">
        <div className="min-h-0 sm:col-span-9">
          <SharedScreen cursorMoved={timeline.cursorMoved} />
        </div>
        <div className="grid min-h-0 grid-cols-3 gap-2 sm:col-span-3 sm:grid-cols-1 sm:grid-rows-3">
          <ParticipantTile
            name="Lina"
            person="lina"
            speaking={timeline.speaker === 'lina'}
            voiceLevel={timeline.voiceLevel}
            className="aspect-[4/3] sm:aspect-auto"
          />
          <ParticipantTile
            name="Omar"
            person="omar"
            speaking={timeline.speaker === 'omar'}
            muted={timeline.speaker !== 'omar'}
            voiceLevel={timeline.voiceLevel}
            className="aspect-[4/3] sm:aspect-auto"
          />
          <ParticipantTile
            name="Sami"
            person="sami"
            speaking={timeline.speaker === 'sami'}
            voiceLevel={timeline.voiceLevel}
            className="aspect-[4/3] sm:aspect-auto"
          />
        </div>
      </div>

      <ChatNote visible={timeline.showChatNote} />

      <ControlBar />
    </div>
  );
}
