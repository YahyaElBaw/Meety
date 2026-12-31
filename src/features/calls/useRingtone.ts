import { useCallback, useEffect, useRef, useState } from 'react';
import type { CallType } from '../../core/callStateMachine';

function getAudioContextCtor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  return (
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  );
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  peakGain = 0.38,
  type: OscillatorType = 'sine',
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffset;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function playOneShotSfx(notes: Array<{ freq: number; offset: number; duration: number; gain: number }>) {
  const AudioCtx = getAudioContextCtor();
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    for (const n of notes) {
      playTone(ctx, n.freq, n.offset, n.duration, n.gain, 'triangle');
    }
    const maxMs = Math.max(...notes.map((n) => (n.offset + n.duration) * 1000)) + 200;
    window.setTimeout(() => void ctx.close().catch(() => {}), maxMs);
  } catch {
    // Ignore audio context errors
  }
}

export function playCallAcceptSfx(): void {
  playOneShotSfx([
    { freq: 523.25, offset: 0, duration: 0.14, gain: 0.34 },
    { freq: 783.99, offset: 0.11, duration: 0.24, gain: 0.36 },
  ]);
}

export function playCallEndSfx(): void {
  playOneShotSfx([
    { freq: 440, offset: 0, duration: 0.14, gain: 0.32 },
    { freq: 293.66, offset: 0.11, duration: 0.24, gain: 0.32 },
  ]);
}

function playRingPattern(ctx: AudioContext, callType: CallType) {
  if (callType === 'audio') {
    // Clear, loud dual-pulse chime for audio calls
    playTone(ctx, 440, 0, 0.36, 0.42, 'triangle');
    playTone(ctx, 554.37, 0.02, 0.36, 0.26, 'sine');
    playTone(ctx, 440, 0.44, 0.46, 0.42, 'triangle');
    playTone(ctx, 554.37, 0.46, 0.46, 0.26, 'sine');
  } else {
    // Brighter ascending 3-note chime for video calls
    playTone(ctx, 523.25, 0, 0.28, 0.38, 'triangle');
    playTone(ctx, 659.25, 0.16, 0.28, 0.4, 'triangle');
    playTone(ctx, 783.99, 0.32, 0.46, 0.45, 'triangle');
  }
}

export function useRingtone(callType: CallType, active: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const [blocked, setBlocked] = useState(false);

  const unlockAndPlay = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    void ctx.resume().then(() => {
      if (ctx.state === 'running') {
        setBlocked(false);
        playRingPattern(ctx, callType);
      }
    });
  }, [callType]);

  useEffect(() => {
    if (!active) return;
    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    ctxRef.current = ctx;

    const trigger = () => {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      if (ctx.state === 'suspended') {
        setBlocked(true);
        return;
      }
      setBlocked(false);
      playRingPattern(ctx, callType);
    };

    trigger();
    const intervalId = window.setInterval(trigger, 2600);

    return () => {
      window.clearInterval(intervalId);
      ctxRef.current = null;
      void ctx.close().catch(() => {});
    };
  }, [active, callType]);

  return { blocked, unlockAndPlay };
}
