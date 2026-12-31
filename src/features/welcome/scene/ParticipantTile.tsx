import { MicOff } from 'lucide-react';
import { PEOPLE, type PersonId, PersonPortrait } from './People';

interface ParticipantTileProps {
  name: string;
  person: PersonId;
  speaking: boolean;
  muted?: boolean;
  cameraOff?: boolean;
  compact?: boolean;
  voiceLevel?: number;
  className?: string;
}

export function ParticipantTile({
  name,
  person,
  speaking,
  muted = false,
  cameraOff = false,
  compact = false,
  voiceLevel = 1,
  className = '',
}: ParticipantTileProps) {
  const spec = PEOPLE[person];
  const glowOpacity = speaking ? Math.min(0.7, 0.35 + voiceLevel * 0.35) : 0;

  return (
    <div
      className={`relative flex flex-col items-center justify-end overflow-hidden rounded-[14px] transition-shadow duration-300 ${
        compact ? 'aspect-[4/3]' : 'h-full w-full'
      } ${className}`}
      style={{
        backgroundColor: spec.bg,
        boxShadow: speaking
          ? `0 0 0 2px #FFB42E, 0 0 0 6px rgb(255 180 46 / ${glowOpacity.toFixed(2)})`
          : '0 0 0 1px rgb(255 255 255 / 0.08)',
      }}
    >
      {cameraOff ? (
        <div className="flex h-full w-full items-center justify-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2B4BF2] text-[15px] font-semibold text-white">
            {name.slice(0, 2).toUpperCase()}
          </div>
        </div>
      ) : (
        <PersonPortrait person={person} />
      )}

      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1">
        <span
          className="truncate rounded-[6px] px-2 py-0.5 text-[13px] leading-[18px] font-medium text-[#E9EDFB]"
          style={{ backgroundColor: 'rgb(19 26 51 / 0.8)' }}
        >
          {name}
        </span>
        {muted ? (
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#E9EDFB]"
            style={{ backgroundColor: 'rgb(19 26 51 / 0.8)' }}
          >
            <MicOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </span>
        ) : null}
      </div>
    </div>
  );
}
