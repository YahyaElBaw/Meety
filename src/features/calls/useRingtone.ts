import { useCallback, useEffect, useRef, useState } from 'react';
import type { CallType } from '../../core/callStateMachine';

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  peakGain = 0.08,
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffset;

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function playRingPattern(ctx: AudioContext, callType: CallType) {
  if (callType === 'audio') {
    // Calm dual-pulse phone chime for audio calls
    playTone(ctx, 440, 0, 0.35, 0.08);
    playTone(ctx, 554.37, 0.02, 0.35, 0.05);
    playTone(ctx, 440, 0.45, 0.45, 0.08);
    playTone(ctx, 554.37, 0.47, 0.45, 0.05);
  } else {
    // Brighter ascending 3-note chime for video calls
    playTone(ctx, 523.25, 0, 0.28, 0.07);
    playTone(ctx, 659.25, 0.18, 0.28, 0.07);
    playTone(ctx, 783.99, 0.36, 0.45, 0.08);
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
    if (!active || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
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
    const intervalId = window.setInterval(trigger, 2800);

    return () => {
      window.clearInterval(intervalId);
      ctxRef.current = null;
      void ctx.close().catch(() => {});
    };
  }, [active, callType]);

  return { blocked, unlockAndPlay };
}
