import { ConnectionQuality } from 'livekit-client';
import { Wifi, WifiOff } from 'lucide-react';
import { strings } from '../../strings/en';

interface SignalIndicatorProps {
  quality: ConnectionQuality | undefined;
}

export function SignalIndicator({ quality }: SignalIndicatorProps) {
  if (quality === ConnectionQuality.Lost) {
    return (
      <span
        role="img"
        aria-label={strings.calls.signalLost}
        title={strings.calls.signalLost}
        className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] text-[var(--color-red)]"
      >
        <WifiOff className="h-3 w-3" aria-hidden="true" />
        <span className="sr-only">{strings.calls.signalLost}</span>
      </span>
    );
  }

  const isWeak = quality === ConnectionQuality.Poor;
  const label = isWeak ? strings.calls.signalWeak : strings.calls.signalGood;

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] ${
        isWeak ? 'text-[var(--color-mango)]' : 'text-[var(--color-green)]'
      }`}
    >
      <Wifi className="h-3 w-3" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
