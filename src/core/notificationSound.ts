export type NotificationSoundPreset = 'chime' | 'bell' | 'ping' | 'silent';

const SOUND_STORAGE_KEY = 'meety-notif-sound';

export function getNotificationSoundPreference(): NotificationSoundPreset {
  if (
    typeof window === 'undefined' ||
    typeof window.localStorage?.getItem !== 'function'
  ) {
    return 'chime';
  }
  const stored = window.localStorage.getItem(SOUND_STORAGE_KEY);
  if (
    stored === 'chime' ||
    stored === 'bell' ||
    stored === 'ping' ||
    stored === 'silent'
  ) {
    return stored;
  }
  return 'chime';
}

export function setNotificationSoundPreference(
  preset: NotificationSoundPreset,
): void {
  if (
    typeof window === 'undefined' ||
    typeof window.localStorage?.setItem !== 'function'
  ) {
    return;
  }
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, preset);
  } catch {
    // Ignore storage errors
  }
}

export function playNotificationChime(
  override?: NotificationSoundPreset,
): void {
  if (typeof window === 'undefined') return;
  const preset = override ?? getNotificationSoundPreference();
  if (preset === 'silent') return;

  const AudioCtx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    const playNote = (
      freq: number,
      offset: number,
      dur: number,
      type: OscillatorType = 'triangle',
      peak = 0.28,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(peak, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    };

    if (preset === 'bell') {
      playNote(659.25, 0, 0.25, 'sine', 0.3);
      playNote(1318.5, 0, 0.22, 'sine', 0.14);
    } else if (preset === 'ping') {
      playNote(987.77, 0, 0.11, 'triangle', 0.28);
      playNote(1174.66, 0.08, 0.16, 'triangle', 0.3);
    } else {
      playNote(587.33, 0, 0.14, 'triangle', 0.28);
      playNote(880, 0.1, 0.22, 'triangle', 0.28);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 450);
  } catch {
    // Ignore audio context errors when autoplay is blocked
  }
}
