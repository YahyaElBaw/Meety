import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Mic, Video, X } from 'lucide-react';
import type { CameraQualityProfile } from '../../core/media/types';
import { isAppleTouchDevice } from '../../core/pushHelpers';
import { strings } from '../../strings/en';
import { Button } from '../../ui/Button';
import {
  useCallStore,
  type PreCallTarget,
  type SelectedDevices,
} from './callStore';

interface PreCallCheckModalProps {
  target: PreCallTarget | null;
  starting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (devices: SelectedDevices) => void;
}

const MEDIA_DEVICES_KEY = 'meety-media-devices-v1';

function readSavedDevices(): {
  audioInputId: string;
  videoInputId: string;
  audioOutputId: string;
} {
  try {
    const raw = window.localStorage.getItem(MEDIA_DEVICES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<{
        audioInputId: string;
        videoInputId: string;
        audioOutputId: string;
      }>;
      return {
        audioInputId: parsed.audioInputId ?? '',
        videoInputId: parsed.videoInputId ?? '',
        audioOutputId: parsed.audioOutputId ?? '',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { audioInputId: '', videoInputId: '', audioOutputId: '' };
}

export function PreCallCheckModal({
  target,
  starting,
  error,
  onClose,
  onConfirm,
}: PreCallCheckModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [cams, setCams] = useState<MediaDeviceInfo[]>([]);
  const [speakers, setSpeakers] = useState<MediaDeviceInfo[]>([]);
  const [savedDevices] = useState(readSavedDevices);
  const [audioInputId, setAudioInputId] = useState(savedDevices.audioInputId);
  const [videoInputId, setVideoInputId] = useState(savedDevices.videoInputId);
  const [audioOutputId, setAudioOutputId] = useState(savedDevices.audioOutputId);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        MEDIA_DEVICES_KEY,
        JSON.stringify({ audioInputId, videoInputId, audioOutputId }),
      );
    } catch {
      // Ignore storage errors
    }
  }, [audioInputId, videoInputId, audioOutputId]);
  const [micLevel, setMicLevel] = useState(0);
  const [permError, setPermError] = useState<string | null>(null);

  const mediaPrefs = useCallStore((s) => s.mediaPrefs);
  const setMediaPrefs = useCallStore((s) => s.setMediaPrefs);
  const isMobile =
    typeof navigator !== 'undefined' &&
    isAppleTouchDevice(navigator.userAgent, navigator.maxTouchPoints ?? 0);

  const { cameraProfile, soundMode, reduceBackgroundNoise } = mediaPrefs;

  const supportsSpeakerSelect =
    typeof HTMLMediaElement !== 'undefined' &&
    'setSinkId' in HTMLMediaElement.prototype;

  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let rafId = 0;

    const startPreview = async () => {
      setPermError(null);
      try {
        const audioOpts: MediaTrackConstraints =
          soundMode === 'original'
            ? {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
                channelCount: 2,
                ...(audioInputId ? { deviceId: { ideal: audioInputId } } : {}),
              }
            : {
                echoCancellation: true,
                noiseSuppression: reduceBackgroundNoise,
                autoGainControl: true,
                ...(audioInputId ? { deviceId: { ideal: audioInputId } } : {}),
              };

        const targetHeight =
          cameraProfile === 'saver'
            ? 360
            : cameraProfile === 'fullhd' && !isMobile
              ? 1080
              : 720;
        const targetWidth = Math.round((targetHeight * 16) / 9);

        // Audio calls must NOT request camera permission; use ideal constraints
        stream = await navigator.mediaDevices.getUserMedia({
          audio: audioOpts,
          video:
            target.callType === 'video'
              ? {
                  width: { ideal: targetWidth },
                  height: { ideal: targetHeight },
                  facingMode: 'user',
                  ...(videoInputId ? { deviceId: { ideal: videoInputId } } : {}),
                }
              : false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        try {
          window.localStorage.setItem('meety-media-permission-granted', '1');
        } catch {
          // Ignore storage errors
        }

        if (target.callType === 'video' && videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) {
          const audioIns = devices.filter((d) => d.kind === 'audioinput');
          const videoIns = devices.filter((d) => d.kind === 'videoinput');
          const audioOuts = devices.filter((d) => d.kind === 'audiooutput');
          setMics(audioIns);
          setCams(videoIns);
          setSpeakers(audioOuts);
          if (!audioInputId && audioIns[0]) setAudioInputId(audioIns[0].deviceId);
          if (!videoInputId && videoIns[0]) setVideoInputId(videoIns[0].deviceId);
          if (!audioOutputId && audioOuts[0]) setAudioOutputId(audioOuts[0].deviceId);
        }

        // Mic level meter
        audioCtx = new AudioContext();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          setMicLevel(Math.min(1, sum / data.length / 80));
          rafId = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        if (!cancelled) {
          setPermError(
            target.callType === 'video'
              ? strings.calls.mediaBlockedCam
              : strings.calls.mediaBlockedMic,
          );
        }
      }
    };

    void startPreview();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (audioCtx) void audioCtx.close().catch(() => {});
    };
  }, [
    target,
    audioInputId,
    videoInputId,
    audioOutputId,
    cameraProfile,
    soundMode,
    reduceBackgroundNoise,
    isMobile,
  ]);

  return (
    <Dialog.Root open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/55" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[14px] bg-[var(--color-surface)] p-5 shadow-xl">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-[17px] font-semibold">
              {strings.calls.preCallTitle}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={strings.common.cancel}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--color-surface-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <p className="mt-1 text-[14px] text-[var(--color-text-muted)]">
            {target?.peerName} ·{' '}
            {target?.callType === 'video'
              ? strings.calls.videoCallLabel
              : strings.calls.audioCallLabel}
          </p>

          {target?.callType === 'video' ? (
            <div className="mt-4 aspect-video w-full overflow-hidden rounded-[14px] bg-[var(--color-ink)]">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full -scale-x-100 object-cover"
              />
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-3 rounded-[14px] bg-[var(--color-surface-subtle)] p-4 text-[14px]">
              <Mic className="h-5 w-5 text-[var(--color-cobalt)]" />
              <span>{strings.calls.preCallAudioOnlyNote}</span>
            </div>
          )}

          {/* Mic level meter */}
          <div className="mt-3 flex items-center gap-2">
            <Mic className="h-4 w-4 text-[var(--color-text-muted)]" />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--color-surface-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--color-mango)] transition-all duration-75"
                style={{ width: `${Math.round(micLevel * 100)}%` }}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {mics.length > 0 ? (
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-medium">
                  {strings.calls.preCallMicLabel}
                </span>
                <select
                  value={audioInputId}
                  onChange={(e) => setAudioInputId(e.target.value)}
                  className="min-h-[44px] rounded-[14px] bg-[var(--color-surface-subtle)] px-3 text-[16px]"
                >
                  {mics.map((m) => (
                    <option key={m.deviceId} value={m.deviceId}>
                      {m.label || strings.calls.preCallMicLabel}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {target?.callType === 'video' && cams.length > 0 ? (
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-medium">
                  {strings.calls.preCallCamLabel}
                </span>
                <select
                  value={videoInputId}
                  onChange={(e) => setVideoInputId(e.target.value)}
                  className="min-h-[44px] rounded-[14px] bg-[var(--color-surface-subtle)] px-3 text-[16px]"
                >
                  {cams.map((c) => (
                    <option key={c.deviceId} value={c.deviceId}>
                      {c.label || strings.calls.preCallCamLabel}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {supportsSpeakerSelect && speakers.length > 1 ? (
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-medium">
                  {strings.calls.preCallSpeakerLabel}
                </span>
                <select
                  value={audioOutputId}
                  onChange={(e) => setAudioOutputId(e.target.value)}
                  className="min-h-[44px] rounded-[14px] bg-[var(--color-surface-subtle)] px-3 text-[16px]"
                >
                  {speakers.map((s) => (
                    <option key={s.deviceId} value={s.deviceId}>
                      {s.label || strings.calls.preCallSpeakerLabel}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {target?.callType === 'video' ? (
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-medium">
                  {strings.calls.qualityLabel}
                </span>
                <select
                  value={mediaPrefs.cameraProfile}
                  onChange={(e) =>
                    setMediaPrefs({
                      cameraProfile: e.target.value as CameraQualityProfile,
                    })
                  }
                  className="min-h-[44px] rounded-[14px] bg-[var(--color-surface-subtle)] px-3 text-[16px]"
                >
                  <option value="saver">{strings.calls.qualitySaver}</option>
                  <option value="auto">{strings.calls.qualityAuto}</option>
                  {!isMobile ? (
                    <option value="fullhd">{strings.calls.qualityFullHd}</option>
                  ) : null}
                </select>
                {mediaPrefs.cameraProfile === 'fullhd' ? (
                  <span className="text-[12px] text-[var(--color-text-muted)]">
                    {strings.calls.fullHdDataWarning}
                  </span>
                ) : null}
              </label>
            ) : null}

            <div className="flex flex-col gap-2 rounded-[14px] bg-[var(--color-surface-subtle)] p-3 text-[14px]">
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>{strings.calls.reduceNoise}</span>
                <input
                  type="checkbox"
                  checked={
                    mediaPrefs.soundMode === 'standard' &&
                    mediaPrefs.reduceBackgroundNoise
                  }
                  disabled={mediaPrefs.soundMode === 'original'}
                  onChange={(e) =>
                    setMediaPrefs({ reduceBackgroundNoise: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#2B4BF2]"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>{strings.calls.originalSound}</span>
                <input
                  type="checkbox"
                  checked={mediaPrefs.soundMode === 'original'}
                  onChange={(e) =>
                    setMediaPrefs({
                      soundMode: e.target.checked ? 'original' : 'standard',
                    })
                  }
                  className="h-4 w-4 accent-[#2B4BF2]"
                />
              </label>
              {mediaPrefs.soundMode === 'original' ? (
                <span className="text-[12px] text-[var(--color-text-muted)]">
                  {strings.calls.originalSoundTip}
                </span>
              ) : null}
            </div>
          </div>

          {permError || error ? (
            <p role="alert" className="mt-3 text-[14px] text-[var(--color-red)]">
              {permError ?? error}
            </p>
          ) : null}

          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              {strings.common.cancel}
            </Button>
            <Button
              type="button"
              disabled={starting || Boolean(permError)}
              onClick={() =>
                onConfirm({
                  audioInputId: audioInputId || undefined,
                  videoInputId: videoInputId || undefined,
                  audioOutputId: audioOutputId || undefined,
                })
              }
            >
              <Video className="h-4 w-4" aria-hidden="true" />
              <span>{strings.calls.preCallStartButton}</span>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
