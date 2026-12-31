import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { Mic, MicOff, Video, VideoOff } from 'lucide-react';
import { normalizeMeetingCodeInput } from '../../core/meetings/meetingCode';
import { isAppleTouchDevice } from '../../core/pushHelpers';
import { strings } from '../../strings/en';
import { BrandLogo } from '../../ui/BrandLogo';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input } from '../../ui/Input';
import {
  getPublicConfig,
  getSupabaseClient,
  invokeAuthedApi,
} from '../auth/supabase';
import { ActiveCallView } from '../calls/ActiveCallView';

const PREJOIN_PREFS_KEY = 'meety-prejoin-prefs';

interface StoredPreJoinPrefs {
  micEnabled: boolean;
  camEnabled: boolean;
  audioInputId: string;
  videoInputId: string;
  audioOutputId: string;
}

function readPreJoinPrefs(): StoredPreJoinPrefs {
  try {
    const raw = window.localStorage.getItem(PREJOIN_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredPreJoinPrefs>;
      return {
        micEnabled: parsed.micEnabled ?? true,
        camEnabled: parsed.camEnabled ?? true,
        audioInputId: parsed.audioInputId ?? '',
        videoInputId: parsed.videoInputId ?? '',
        audioOutputId: parsed.audioOutputId ?? '',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    micEnabled: true,
    camEnabled: true,
    audioInputId: '',
    videoInputId: '',
    audioOutputId: '',
  };
}

export function PreJoinPage() {
  const { code: rawCode, slug: rawSlug } = useParams<{
    code?: string;
    slug?: string;
  }>();
  const codeOrSlug =
    normalizeMeetingCodeInput(rawCode ?? rawSlug ?? '') ??
    (rawCode ?? rawSlug ?? '');

  const config = getPublicConfig();
  const client = getSupabaseClient();
  const initialPrefs = readPreJoinPrefs();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [micEnabled, setMicEnabled] = useState(initialPrefs.micEnabled);
  const [camEnabled, setCamEnabled] = useState(initialPrefs.camEnabled);
  const [audioInputId, setAudioInputId] = useState(initialPrefs.audioInputId);
  const [videoInputId, setVideoInputId] = useState(initialPrefs.videoInputId);
  const [audioOutputId, setAudioOutputId] = useState(initialPrefs.audioOutputId);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [cams, setCams] = useState<MediaDeviceInfo[]>([]);
  const [speakers, setSpeakers] = useState<MediaDeviceInfo[]>([]);
  const [micLevel, setMicLevel] = useState(0);
  const [permError, setPermError] = useState<string | null>(null);

  const [isSignedIn, setIsSignedIn] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestId, setGuestId] = useState<string | null>(null);
  const [meetingTitle, setMeetingTitle] = useState('');
  const [presentCount, setPresentCount] = useState<number | null>(null);
  const [status, setStatus] = useState<
    'form' | 'waiting' | 'admitted' | 'rejected'
  >('form');
  const [token, setToken] = useState<string | null>(null);
  const [livekitUrl, setLivekitUrl] = useState<string>(config.livekitUrl);
  const [roomName, setRoomName] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isIos =
    typeof navigator !== 'undefined' &&
    isAppleTouchDevice(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  const supportsSpeakerSelect =
    typeof HTMLMediaElement !== 'undefined' &&
    'setSinkId' in HTMLMediaElement.prototype;

  // Persist pre-join device & mute choices
  useEffect(() => {
    try {
      window.localStorage.setItem(
        PREJOIN_PREFS_KEY,
        JSON.stringify({
          micEnabled,
          camEnabled,
          audioInputId,
          videoInputId,
          audioOutputId,
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }, [micEnabled, camEnabled, audioInputId, videoInputId, audioOutputId]);

  const callGuestApi = async (body: Record<string, unknown>) => {
    const res = await fetch(`${config.supabaseUrl}/functions/v1/guest-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.supabasePublishableKey,
      },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(
        typeof data.error === 'string' ? data.error : 'Could not join meeting.',
      );
    }
    return data;
  };

  // Load auth status & meeting preview (title + people already there)
  useEffect(() => {
    if (!codeOrSlug) return;
    let active = true;

    if (client) {
      void client.auth.getSession().then(({ data }) => {
        if (active) setIsSignedIn(Boolean(data.session));
      });
    }

    void callGuestApi({ action: 'preview', slug: codeOrSlug })
      .then((data) => {
        if (!active) return;
        setMeetingTitle(String(data.title ?? 'Meeting'));
        if (typeof data.presentCount === 'number') {
          setPresentCount(data.presentCount);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'This meeting code is invalid or has expired.',
          );
        }
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codeOrSlug]);

  // Local camera & microphone preview (ideal constraints; can join without either)
  useEffect(() => {
    if (status !== 'form') return;
    if (!micEnabled && !camEnabled) {
      setMicLevel(0);
      if (videoRef.current) videoRef.current.srcObject = null;
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let rafId = 0;

    const startPreview = async () => {
      setPermError(null);
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: micEnabled
            ? audioInputId
              ? { deviceId: { ideal: audioInputId } }
              : true
            : false,
          video: camEnabled
            ? {
                facingMode: 'user',
                ...(videoInputId ? { deviceId: { ideal: videoInputId } } : {}),
              }
            : false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        if (camEnabled && videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) {
          setMics(devices.filter((d) => d.kind === 'audioinput'));
          setCams(devices.filter((d) => d.kind === 'videoinput'));
          setSpeakers(devices.filter((d) => d.kind === 'audiooutput'));
        }

        if (micEnabled && stream.getAudioTracks().length > 0) {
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
        }
      } catch {
        if (!cancelled) {
          setPermError(
            isIos
              ? strings.meetings.safariPermissionHelp
              : strings.meetings.permissionBlockedHelp,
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
  }, [status, micEnabled, camEnabled, audioInputId, videoInputId, isIos]);

  const handleJoin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!codeOrSlug) return;
    if (!isSignedIn && !guestName.trim()) return;
    setError(null);
    setSubmitting(true);

    try {
      if (isSignedIn) {
        const res = await invokeAuthedApi<{
          status: 'admitted' | 'waiting';
          guestId?: string;
          meeting: { title: string; roomName: string };
          token?: string;
          url?: string | null;
        }>('meetings-api', {
          action: 'joinByCode',
          code: codeOrSlug,
        });

        setMeetingTitle(res.meeting.title);
        setRoomName(res.meeting.roomName);

        if (res.status === 'admitted' && res.token) {
          setToken(res.token);
          if (res.url) setLivekitUrl(res.url);
          setStatus('admitted');
        } else {
          setGuestId(res.guestId ?? null);
          setStatus('waiting');
        }
        return;
      }

      const data = await callGuestApi({
        action: 'enter',
        slug: codeOrSlug,
        guestName: guestName.trim(),
      });
      setMeetingTitle(String(data.title ?? 'Meeting'));
      setGuestId(String(data.guestId));

      if (data.status === 'admitted' && typeof data.token === 'string') {
        setToken(data.token);
        setRoomName(String(data.roomName ?? ''));
        if (typeof data.url === 'string' && data.url) setLivekitUrl(data.url);
        setStatus('admitted');
      } else {
        setStatus('waiting');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join meeting.');
    } finally {
      setSubmitting(false);
    }
  };

  // Listen for host admission while waiting in lobby
  useEffect(() => {
    if (status !== 'waiting' || !guestId || !codeOrSlug) return;
    let active = true;

    const claimToken = async () => {
      try {
        const data = await callGuestApi({
          action: 'claim',
          slug: codeOrSlug,
          guestId,
        });
        if (!active) return;
        if (data.status === 'admitted' && typeof data.token === 'string') {
          setToken(data.token);
          setRoomName(String(data.roomName ?? ''));
          if (typeof data.url === 'string' && data.url) setLivekitUrl(data.url);
          setStatus('admitted');
        } else if (data.status === 'rejected') {
          setStatus('rejected');
        }
      } catch (err) {
        if (active && err instanceof Error && err.message.includes('cannot')) {
          setStatus('rejected');
        }
      }
    };

    const channel = client?.channel(`user:guest-${guestId}`);
    channel
      ?.on('broadcast', { event: 'guest_admitted' }, () => {
        void claimToken();
      })
      .on('broadcast', { event: 'guest_rejected' }, () => {
        if (active) setStatus('rejected');
      })
      .subscribe();

    const pollId = window.setInterval(() => {
      void claimToken();
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      if (channel && client) void client.removeChannel(channel);
    };
  });

  if (status === 'admitted' && token && livekitUrl) {
    return (
      <ActiveCallView
        call={{
          callId: guestId ?? codeOrSlug,
          conversationId: '',
          roomName,
          callType: camEnabled ? 'video' : 'audio',
          peerId: 'meeting',
          peerName: meetingTitle || codeOrSlug,
          peerAvatarUrl: null,
        }}
        status="active"
        token={token}
        livekitUrl={livekitUrl}
        devices={{
          audioInputId: micEnabled ? audioInputId || undefined : undefined,
          videoInputId: camEnabled ? videoInputId || undefined : undefined,
          audioOutputId: audioOutputId || undefined,
        }}
        minimised={false}
        conversation={null}
        currentUserId={`guest-${guestId ?? '0'}`}
        currentUserName={guestName || 'Participant'}
        onlineUsers={new Set()}
        onMinimiseChange={() => {}}
        onConnected={() => {}}
        onReconnecting={() => {}}
        onReconnected={() => {}}
        onEnd={() => {
          setToken(null);
          setStatus('form');
        }}
      />
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center p-4">
      <Card className="w-full max-w-lg space-y-4 p-6">
        <BrandLogo variant="wordmark" />

        {status === 'form' ? (
          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <h1 className="text-[22px] font-semibold">
                {meetingTitle || strings.meetings.guestTitle}
              </h1>
              {presentCount !== null ? (
                <p className="text-[13px] text-[var(--color-text-muted)]">
                  {strings.meetings.peopleInRoom(presentCount)}
                </p>
              ) : null}
            </div>

            {/* Large camera preview */}
            <div className="relative aspect-video w-full overflow-hidden rounded-[14px] bg-[var(--color-ink)]">
              {camEnabled ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full -scale-x-100 object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[15px] text-[var(--color-stage-muted)]">
                  {strings.calls.camOff}
                </div>
              )}

              <div className="absolute bottom-3 start-1/2 flex -translate-x-1/2 gap-3">
                <button
                  type="button"
                  onClick={() => setMicEnabled((v) => !v)}
                  aria-label={
                    micEnabled ? strings.calls.micOn : strings.calls.micOff
                  }
                  className={`flex h-11 w-11 items-center justify-center rounded-full text-white ${
                    micEnabled ? 'bg-black/60' : 'bg-[var(--color-red)]'
                  }`}
                >
                  {micEnabled ? (
                    <Mic className="h-5 w-5" />
                  ) : (
                    <MicOff className="h-5 w-5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setCamEnabled((v) => !v)}
                  aria-label={
                    camEnabled ? strings.calls.camOn : strings.calls.camOff
                  }
                  className={`flex h-11 w-11 items-center justify-center rounded-full text-white ${
                    camEnabled ? 'bg-black/60' : 'bg-[var(--color-red)]'
                  }`}
                >
                  {camEnabled ? (
                    <Video className="h-5 w-5" />
                  ) : (
                    <VideoOff className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>

            {micEnabled ? (
              <div className="flex items-center gap-2">
                <Mic className="h-4 w-4 text-[var(--color-text-muted)]" />
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--color-surface-subtle)]">
                  <div
                    className="h-full rounded-full bg-[var(--color-mango)] transition-all duration-75"
                    style={{ width: `${Math.round(micLevel * 100)}%` }}
                  />
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {mics.length > 0 ? (
                <select
                  value={audioInputId}
                  onChange={(e) => setAudioInputId(e.target.value)}
                  aria-label={strings.calls.preCallMicLabel}
                  className="min-h-[44px] rounded-[14px] bg-[var(--color-surface-subtle)] px-3 text-[14px]"
                >
                  {mics.map((m) => (
                    <option key={m.deviceId} value={m.deviceId}>
                      {m.label || strings.calls.preCallMicLabel}
                    </option>
                  ))}
                </select>
              ) : null}
              {cams.length > 0 ? (
                <select
                  value={videoInputId}
                  onChange={(e) => setVideoInputId(e.target.value)}
                  aria-label={strings.calls.preCallCamLabel}
                  className="min-h-[44px] rounded-[14px] bg-[var(--color-surface-subtle)] px-3 text-[14px]"
                >
                  {cams.map((c) => (
                    <option key={c.deviceId} value={c.deviceId}>
                      {c.label || strings.calls.preCallCamLabel}
                    </option>
                  ))}
                </select>
              ) : null}
              {supportsSpeakerSelect && speakers.length > 1 ? (
                <select
                  value={audioOutputId}
                  onChange={(e) => setAudioOutputId(e.target.value)}
                  aria-label={strings.calls.preCallSpeakerLabel}
                  className="min-h-[44px] rounded-[14px] bg-[var(--color-surface-subtle)] px-3 text-[14px] sm:col-span-2"
                >
                  {speakers.map((s) => (
                    <option key={s.deviceId} value={s.deviceId}>
                      {s.label || strings.calls.preCallSpeakerLabel}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

            {!isSignedIn ? (
              <Input
                label={strings.meetings.guestNameLabel}
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder={strings.meetings.guestNamePlaceholder}
                required
              />
            ) : null}

            {permError ? (
              <p role="alert" className="text-[13px] text-[var(--color-red)]">
                {permError}
              </p>
            ) : null}

            {error ? (
              <p role="alert" className="text-[14px] text-[var(--color-red)]">
                {error}
              </p>
            ) : null}

            <Button type="submit" disabled={submitting} className="w-full">
              <Video className="h-4 w-4" aria-hidden="true" />
              <span>{strings.meetings.guestJoinButton}</span>
            </Button>
          </form>
        ) : status === 'waiting' ? (
          <div className="space-y-2 py-6 text-center">
            <h1 className="text-[20px] font-semibold">{meetingTitle}</h1>
            <p className="text-[15px] text-[var(--color-text-muted)]">
              {strings.meetings.waitingInLobby}
            </p>
          </div>
        ) : (
          <p
            role="alert"
            className="py-6 text-center text-[15px] text-[var(--color-red)]"
          >
            {strings.meetings.rejectedMessage}
          </p>
        )}
      </Card>
    </div>
  );
}
