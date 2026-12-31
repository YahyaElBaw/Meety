import { type RefObject, useEffect, useState } from 'react';
import type { PersonId } from './People';

export interface SceneTimelineState {
  speaker: PersonId;
  cursorMoved: boolean;
  showChatNote: boolean;
  voiceLevel: number;
}

const STILL_STATE: SceneTimelineState = {
  speaker: 'lina',
  cursorMoved: false,
  showChatNote: false,
  voiceLevel: 0.85,
};

function stateForElapsedMs(ms: number): SceneTimelineState {
  const sec = (ms % 12000) / 1000;
  // Gentle simulated voice pulse between 0.55 and 1.0
  const voiceLevel = 0.775 + 0.225 * Math.sin((ms / 240) * Math.PI);

  if (sec < 4) {
    return {
      speaker: 'lina',
      cursorMoved: false,
      showChatNote: false,
      voiceLevel,
    };
  }
  if (sec < 7) {
    return {
      speaker: 'omar',
      cursorMoved: true,
      showChatNote: false,
      voiceLevel,
    };
  }
  if (sec < 9) {
    return {
      speaker: 'omar',
      cursorMoved: true,
      showChatNote: true,
      voiceLevel,
    };
  }
  return {
    speaker: 'sami',
    cursorMoved: true,
    showChatNote: false,
    voiceLevel,
  };
}

export function useSceneTimeline(
  containerRef: RefObject<HTMLElement | null>,
  paused = false,
): SceneTimelineState {
  const [state, setState] = useState<SceneTimelineState>(STILL_STATE);

  useEffect(() => {
    if (paused) {
      setState(STILL_STATE);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setState(STILL_STATE);
      return;
    }

    let inView = true;
    let tabVisible =
      typeof document !== 'undefined' ? !document.hidden : true;
    let elapsedMs = 0;
    let lastTick = performance.now();

    const observer =
      typeof IntersectionObserver !== 'undefined' && containerRef.current
        ? new IntersectionObserver(
            ([entry]) => {
              inView = entry?.isIntersecting ?? true;
              lastTick = performance.now();
            },
            { threshold: 0.1 },
          )
        : null;

    if (observer && containerRef.current) {
      observer.observe(containerRef.current);
    }

    const onVisibility = () => {
      tabVisible = !document.hidden;
      lastTick = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const id = window.setInterval(() => {
      const now = performance.now();
      if (inView && tabVisible) {
        elapsedMs = (elapsedMs + (now - lastTick)) % 12000;
        setState(stateForElapsedMs(elapsedMs));
      }
      lastTick = now;
    }, 200);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
    };
  }, [containerRef, paused]);

  return state;
}
