import {
  Hand,
  MessageSquare,
  Mic,
  MonitorUp,
  PhoneOff,
  Video,
} from 'lucide-react';

interface ControlBarProps {
  compact?: boolean;
}

export function ControlBar({ compact = false }: ControlBarProps) {
  const buttons = [
    { icon: Mic, bg: '#1C2444', color: '#E9EDFB' },
    { icon: Video, bg: '#1C2444', color: '#E9EDFB' },
    { icon: MonitorUp, bg: '#2B4BF2', color: '#FFFFFF' },
    ...(compact
      ? []
      : [
          { icon: Hand, bg: '#1C2444', color: '#E9EDFB' },
          { icon: MessageSquare, bg: '#1C2444', color: '#E9EDFB' },
        ]),
    { icon: PhoneOff, bg: '#D92D3A', color: '#FFFFFF' },
  ];

  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-center gap-2"
    >
      {buttons.map(({ icon: Icon, bg, color }, idx) => (
        <span
          key={idx}
          tabIndex={-1}
          className="flex h-[44px] w-[44px] items-center justify-center rounded-full"
          style={{ backgroundColor: bg, color }}
        >
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </span>
      ))}
    </div>
  );
}
