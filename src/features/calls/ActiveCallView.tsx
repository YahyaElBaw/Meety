import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VideoTrack,
  isTrackReference,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useTracks,
} from '@livekit/components-react';
import {
  ConnectionQuality,
  ConnectionState,
  RoomEvent,
  Track,
  type Participant,
} from 'livekit-client';
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { ActiveCallInfo } from '../../core/callStateMachine';
import { buildRoomOptions, buildScreenShareOptions } from '../../core/mediaConfig';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';
import type { SelectedDevices } from './callStore';
import { useWakeLock } from './useWakeLock';

interface ActiveCallViewProps {
  call: ActiveCallInfo;
  status: 'outgoing' | 'connecting' | 'active' | 'reconnecting';
  token: string;
  livekitUrl: string;
  devices: SelectedDevices;
  minimised: boolean;
  onMinimiseChange: (minimised: boolean) => void;
  onConnected: () => void;
  onReconnecting: () => void;
  onReconnected: () => void;
  onEnd: () => void;
}

export function ActiveCallView({
  call,
  status,
  token,
  livekitUrl,
  devices,
  minimised,
  onMinimiseChange,
  onConnected,
  onReconnecting,
  onReconnected,
  onEnd,
}: ActiveCallViewProps) {
  const roomOptions = useMemo(() => buildRoomOptions(), []);

  return (
    <LiveKitRoom
      serverUrl={livekitUrl}
      token={token}
      connect={true}
      audio={
        devices.audioInputId
          ? { deviceId: devices.audioInputId }
          : true
      }
      video={
        call.callType === 'video'
          ? devices.videoInputId
            ? { deviceId: devices.videoInputId }
            : true
          : false
      }
      options={roomOptions}
      onConnected={onConnected}
      onDisconnected={onEnd}
    >
      <ActiveCallStage
        call={call}
        status={status}
        devices={devices}
        minimised={minimised}
        onMinimiseChange={onMinimiseChange}
        onReconnecting={onReconnecting}
        onReconnected={onReconnected}
        onEnd={onEnd}
      />
    </LiveKitRoom>
  );
}

interface ActiveCallStageProps {
  call: ActiveCallInfo;
  status: 'outgoing' | 'connecting' | 'active' | 'reconnecting';
  devices: SelectedDevices;
  minimised: boolean;
  onMinimiseChange: (minimised: boolean) => void;
  onReconnecting: () => void;
  onReconnected: () => void;
  onEnd: () => void;
}

function ActiveCallStage({
  call,
  status,
  devices,
  minimised,
  onMinimiseChange,
  onReconnecting,
  onReconnected,
  onEnd,
}: ActiveCallStageProps) {
  const room = useRoomContext();
  const {
    localParticipant,
    isMicrophoneEnabled,
    isCameraEnabled,
    isScreenShareEnabled,
  } = useLocalParticipant();
  const participants = useParticipants();
  const cameraTracks = useTracks([Track.Source.Camera], {
    onlySubscribed: false,
  });
  const screenTracks = useTracks([Track.Source.ScreenShare], {
    onlySubscribed: false,
  });

  const [canPlaybackAudio, setCanPlaybackAudio] = useState(
    room.canPlaybackAudio,
  );
  const [weakConnection, setWeakConnection] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedOutputId, setSelectedOutputId] = useState(
    devices.audioOutputId ?? '',
  );
  const [mediaAnnouncement, setMediaAnnouncement] = useState('');

  const controlsBarRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const supportsScreenShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getDisplayMedia === 'function';

  const supportsAudioOutputSwitch =
    typeof HTMLMediaElement !== 'undefined' &&
    'setSinkId' in HTMLMediaElement.prototype &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.enumerateDevices === 'function';

  useWakeLock(status === 'active' || status === 'reconnecting');

  // Call duration timer once active
  useEffect(() => {
    if (status !== 'active') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  // Apply initial output device if selected in pre-call check
  useEffect(() => {
    if (devices.audioOutputId && supportsAudioOutputSwitch) {
      void room
        .switchActiveDevice('audiooutput', devices.audioOutputId)
        .catch(() => {});
    }
  }, [devices.audioOutputId, room, supportsAudioOutputSwitch]);

  // Enumerate output devices
  useEffect(() => {
    if (!supportsAudioOutputSwitch) return;
    let active = true;
    const load = async () => {
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        if (!active) return;
        setAudioOutputs(list.filter((d) => d.kind === 'audiooutput'));
      } catch {
        // Ignore
      }
    };
    void load();
    navigator.mediaDevices.addEventListener('devicechange', load);
    return () => {
      active = false;
      navigator.mediaDevices.removeEventListener('devicechange', load);
    };
  }, [supportsAudioOutputSwitch]);

  // Room events: audio playback, reconnection, connection quality
  useEffect(() => {
    const onAudioPlayback = () => setCanPlaybackAudio(room.canPlaybackAudio);
    const onConnState = (state: ConnectionState) => {
      if (state === ConnectionState.Reconnecting) {
        onReconnecting();
      } else if (state === ConnectionState.Connected) {
        onReconnected();
      }
    };
    const onQualityChanged = (
      quality: ConnectionQuality,
      participant: Participant,
    ) => {
      if (participant.isLocal) {
        setWeakConnection(
          quality === ConnectionQuality.Poor ||
            quality === ConnectionQuality.Lost,
        );
      }
    };

    room.on(RoomEvent.AudioPlaybackStatusChanged, onAudioPlayback);
    room.on(RoomEvent.ConnectionStateChanged, onConnState);
    room.on(RoomEvent.ConnectionQualityChanged, onQualityChanged);

    return () => {
      room.off(RoomEvent.AudioPlaybackStatusChanged, onAudioPlayback);
      room.off(RoomEvent.ConnectionStateChanged, onConnState);
      room.off(RoomEvent.ConnectionQualityChanged, onQualityChanged);
    };
  }, [onReconnected, onReconnecting, room]);

  // Auto-hide controls after 4s on video calls unless keyboard focus is inside
  const resetHideTimer = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (!isCameraEnabled || minimised) return;

    hideTimerRef.current = window.setTimeout(() => {
      const focusedInside = controlsBarRef.current?.contains(
        document.activeElement,
      );
      if (!focusedInside) {
        setControlsVisible(false);
      }
    }, 4000);
  }, [isCameraEnabled, minimised]);

  useEffect(() => {
    resetHideTimer();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [resetHideTimer]);

  const handleToggleMic = useCallback(() => {
    const next = !isMicrophoneEnabled;
    void localParticipant.setMicrophoneEnabled(next).then(() => {
      setMediaAnnouncement(next ? strings.calls.micOn : strings.calls.micOff);
    });
  }, [isMicrophoneEnabled, localParticipant]);

  const handleToggleCamera = useCallback(() => {
    const next = !isCameraEnabled;
    void localParticipant.setCameraEnabled(next).then(() => {
      setMediaAnnouncement(next ? strings.calls.camOn : strings.calls.camOff);
    });
  }, [isCameraEnabled, localParticipant]);

  const activeScreenTrack = screenTracks.find(
    (t) =>
      isTrackReference(t) &&
      (t.publication.isSubscribed || t.participant.isLocal),
  );
  const someoneElseSharing = Boolean(
    activeScreenTrack && !activeScreenTrack.participant.isLocal,
  );

  const handleToggleScreenShare = useCallback(() => {
    if (!supportsScreenShare || someoneElseSharing) return;
    void localParticipant
      .setScreenShareEnabled(
        !isScreenShareEnabled,
        buildScreenShareOptions('text', true),
      )
      .catch(() => {});
  }, [
    isScreenShareEnabled,
    localParticipant,
    someoneElseSharing,
    supportsScreenShare,
  ]);

  const handleEnd = useCallback(() => {
    void room.disconnect(true);
    onEnd();
  }, [onEnd, room]);

  // PC keyboard shortcuts: M mic, V camera, S share, Esc minimise
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        handleToggleMic();
      } else if (key === 'v') {
        e.preventDefault();
        handleToggleCamera();
      } else if (key === 's') {
        e.preventDefault();
        handleToggleScreenShare();
      } else if (e.key === 'Escape' && !minimised) {
        e.preventDefault();
        onMinimiseChange(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleToggleCamera,
    handleToggleMic,
    handleToggleScreenShare,
    minimised,
    onMinimiseChange,
  ]);

  const durationText = `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(elapsedSec % 60).padStart(2, '0')}`;
  const remoteParticipant = participants.find((p) => !p.isLocal);
  const remoteCameraTrack = remoteParticipant
    ? cameraTracks.find((t) => t.participant.sid === remoteParticipant.sid)
    : undefined;
  const localCameraTrack = cameraTracks.find((t) => t.participant.isLocal);

  if (minimised) {
    return (
      <>
        <RoomAudioRenderer />
        <div className="fixed bottom-16 end-4 z-50 flex items-center gap-3 rounded-full bg-[var(--color-ink)] px-4 py-2 text-white shadow-xl lg:bottom-4">
          <Avatar
            src={call.peerAvatarUrl}
            name={call.peerName}
            size="sm"
            online
          />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-medium">{call.peerName}</p>
            <p className="text-[12px] text-[var(--color-stage-muted)]">
              {status === 'reconnecting'
                ? strings.calls.reconnecting
                : durationText}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onMinimiseChange(false)}
            aria-label={strings.calls.returnToCall}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-stage-surface)]"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleEnd}
            aria-label={strings.calls.endCall}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-red)]"
          >
            <PhoneOff className="h-4 w-4" />
          </button>
        </div>
      </>
    );
  }

  return (
    <div
      onMouseMove={resetHideTimer}
      onTouchStart={resetHideTimer}
      className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col bg-[var(--color-ink)] text-white"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <RoomAudioRenderer />
      <div className="sr-only" aria-live="polite">
        {mediaAnnouncement}
      </div>

      {/* Top bar */}
      <header className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-[17px] font-semibold">{call.peerName}</span>
          <span className="rounded-full bg-[var(--color-stage-surface)] px-2.5 py-0.5 text-[13px] text-[var(--color-stage-muted)]">
            {status === 'outgoing'
              ? strings.calls.calling
              : status === 'connecting'
                ? strings.calls.connecting
                : status === 'reconnecting'
                  ? strings.calls.reconnecting
                  : durationText}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!canPlaybackAudio ? (
            <button
              type="button"
              onClick={() =>
                void room.startAudio().then(() => {
                  setCanPlaybackAudio(room.canPlaybackAudio);
                })
              }
              className="flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--color-cobalt)] px-4 py-2 text-[14px] font-medium"
            >
              <Volume2 className="h-4 w-4" />
              <span>{strings.calls.tapToHearAudio}</span>
            </button>
          ) : null}

          {supportsAudioOutputSwitch && audioOutputs.length > 1 ? (
            <select
              value={selectedOutputId}
              onChange={(e) => {
                setSelectedOutputId(e.target.value);
                void room
                  .switchActiveDevice('audiooutput', e.target.value)
                  .catch(() => {});
              }}
              aria-label={strings.calls.preCallSpeakerLabel}
              className="min-h-[44px] rounded-[14px] bg-[var(--color-stage-surface)] px-3 text-[14px]"
            >
              {audioOutputs.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || strings.calls.preCallSpeakerLabel}
                </option>
              ))}
            </select>
          ) : null}

          <button
            type="button"
            onClick={() => onMinimiseChange(true)}
            aria-label={strings.calls.minimise}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-stage-surface)]"
          >
            <Minimize2 className="h-5 w-5" />
          </button>
        </div>
      </header>

      {weakConnection ? (
        <div className="mx-4 mb-2 rounded-[14px] bg-[var(--color-stage-surface)] px-4 py-2 text-center text-[14px] text-[var(--color-stage-text)]">
          {strings.calls.weakConnection}
        </div>
      ) : null}

      {/* Main stage */}
      <main className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-2">
        {activeScreenTrack ? (
          <div className="flex h-full w-full flex-col gap-3 lg:flex-row">
            <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] bg-[#0b1020]">
              <div className="bg-[var(--color-stage-surface)] px-3 py-2 text-[13px]">
                {strings.calls.someoneSharing(
                  activeScreenTrack.participant.isLocal
                    ? strings.calls.youLabel
                    : call.peerName,
                )}
              </div>
              <VideoTrack
                trackRef={activeScreenTrack}
                playsInline
                className="h-full w-full flex-1 object-contain"
              />
            </div>
            <div className="flex h-28 shrink-0 gap-2 lg:h-full lg:w-56 lg:flex-col">
              <VoiceGlowTile
                name={call.peerName}
                avatarUrl={call.peerAvatarUrl}
                participant={remoteParticipant}
                trackRef={remoteCameraTrack}
              />
              <VoiceGlowTile
                name={strings.calls.youLabel}
                avatarUrl={null}
                participant={localParticipant}
                trackRef={localCameraTrack}
                isLocal
              />
            </div>
          </div>
        ) : (
          <div className="relative h-full w-full">
            <VoiceGlowTile
              name={call.peerName}
              avatarUrl={call.peerAvatarUrl}
              participant={remoteParticipant}
              trackRef={remoteCameraTrack}
            />
            {isCameraEnabled ? (
              <div className="absolute bottom-3 end-3 h-36 w-28 overflow-hidden rounded-[14px] shadow-xl sm:h-40 sm:w-56">
                <VoiceGlowTile
                  name={strings.calls.youLabel}
                  avatarUrl={null}
                  participant={localParticipant}
                  trackRef={localCameraTrack}
                  isLocal
                />
              </div>
            ) : null}
          </div>
        )}
      </main>

      {/* Controls bar */}
      <footer
        ref={controlsBarRef}
        className={`flex justify-center px-4 py-4 transition-opacity duration-200 ${
          controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleMic}
            aria-label={
              isMicrophoneEnabled ? strings.calls.micOn : strings.calls.micOff
            }
            className={`flex h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium ${
              isMicrophoneEnabled
                ? 'bg-[var(--color-stage-surface)]'
                : 'bg-[#3b4466]'
            }`}
          >
            {isMicrophoneEnabled ? (
              <Mic className="h-5 w-5" />
            ) : (
              <MicOff className="h-5 w-5" />
            )}
            <span className="hidden sm:inline">
              {isMicrophoneEnabled ? strings.calls.micOn : strings.calls.micOff}
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleCamera}
            aria-label={
              isCameraEnabled ? strings.calls.camOn : strings.calls.camOff
            }
            className={`flex h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium ${
              isCameraEnabled
                ? 'bg-[var(--color-stage-surface)]'
                : 'bg-[#3b4466]'
            }`}
          >
            {isCameraEnabled ? (
              <Video className="h-5 w-5" />
            ) : (
              <VideoOff className="h-5 w-5" />
            )}
            <span className="hidden sm:inline">
              {isCameraEnabled ? strings.calls.camOn : strings.calls.camOff}
            </span>
          </button>

          {supportsScreenShare ? (
            <button
              type="button"
              onClick={handleToggleScreenShare}
              disabled={someoneElseSharing}
              aria-label={
                isScreenShareEnabled
                  ? strings.calls.shareStop
                  : strings.calls.shareStart
              }
              className={`flex h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium disabled:opacity-45 ${
                isScreenShareEnabled
                  ? 'bg-[var(--color-cobalt)]'
                  : 'bg-[var(--color-stage-surface)]'
              }`}
            >
              {isScreenShareEnabled ? (
                <MonitorOff className="h-5 w-5" />
              ) : (
                <Monitor className="h-5 w-5" />
              )}
              <span className="hidden sm:inline">
                {isScreenShareEnabled
                  ? strings.calls.shareStop
                  : strings.calls.shareStart}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleEnd}
            aria-label={strings.calls.endCall}
            className="flex h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full bg-[var(--color-red)] px-5 text-[15px] font-medium text-white"
          >
            <PhoneOff className="h-5 w-5" />
            <span className="hidden sm:inline">{strings.calls.endCall}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}

interface VoiceGlowTileProps {
  name: string;
  avatarUrl: string | null;
  participant: Participant | undefined;
  trackRef: ReturnType<typeof useTracks>[number] | undefined;
  isLocal?: boolean;
}

function VoiceGlowTile({
  name,
  avatarUrl,
  participant,
  trackRef,
  isLocal = false,
}: VoiceGlowTileProps) {
  const isSpeaking = participant?.isSpeaking ?? false;
  const audioLevel = participant?.audioLevel ?? 0;
  const glowSpread = isSpeaking ? Math.round(12 + audioLevel * 28) : 0;

  return (
    <motion.div
      animate={{
        boxShadow: isSpeaking
          ? `0 0 0 3px var(--color-mango), 0 0 ${glowSpread}px rgba(255, 180, 46, 0.55)`
          : '0 0 0 0px transparent',
      }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[14px] bg-[var(--color-stage-surface)]"
    >
      {trackRef && isTrackReference(trackRef) && !trackRef.publication.isMuted ? (
        <VideoTrack
          trackRef={trackRef}
          playsInline
          muted={isLocal}
          className={`h-full w-full object-cover ${
            isLocal ? '-scale-x-100' : ''
          }`}
        />
      ) : (
        <Avatar src={avatarUrl} name={name} size="lg" />
      )}

      <span className="absolute bottom-2 start-2 rounded-full bg-black/55 px-2.5 py-0.5 text-[13px] text-white">
        {name}
      </span>
    </motion.div>
  );
}
