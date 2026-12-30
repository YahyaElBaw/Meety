import { useCallback, useEffect, useState } from 'react';
import {
  RoomAudioRenderer,
  VideoTrack,
  isTrackReference,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useTracks,
} from '@livekit/components-react';
import {
  ConnectionState,
  RoomEvent,
  Track,
  type Participant,
} from 'livekit-client';
import {
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { buildScreenShareOptions } from '../../core/mediaConfig';
import { strings } from '../../strings/en';
import { useWakeLock } from './useWakeLock';

interface Phase0RoomStageProps {
  roomName: string;
  onLeave: () => void;
}

export function Phase0RoomStage({ roomName, onLeave }: Phase0RoomStageProps) {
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
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    room.state,
  );
  const [videoShareMode, setVideoShareMode] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedOutputId, setSelectedOutputId] = useState<string>('');

  const supportsScreenShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getDisplayMedia === 'function';

  const supportsAudioOutputSwitch =
    typeof HTMLMediaElement !== 'undefined' &&
    'setSinkId' in HTMLMediaElement.prototype &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.enumerateDevices === 'function';

  const wakeLockActive = useWakeLock(
    connectionState === ConnectionState.Connected,
  );

  useEffect(() => {
    const onAudioPlaybackChanged = () => {
      setCanPlaybackAudio(room.canPlaybackAudio);
    };
    const onConnectionStateChanged = (state: ConnectionState) => {
      setConnectionState(state);
    };

    room.on(RoomEvent.AudioPlaybackStatusChanged, onAudioPlaybackChanged);
    room.on(RoomEvent.ConnectionStateChanged, onConnectionStateChanged);

    return () => {
      room.off(RoomEvent.AudioPlaybackStatusChanged, onAudioPlaybackChanged);
      room.off(RoomEvent.ConnectionStateChanged, onConnectionStateChanged);
    };
  }, [room]);

  useEffect(() => {
    if (!supportsAudioOutputSwitch) return;
    let active = true;

    const loadOutputs = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!active) return;
        const outputs = devices.filter((d) => d.kind === 'audiooutput');
        setAudioOutputs(outputs);
        if (outputs.length > 0 && !selectedOutputId) {
          setSelectedOutputId(outputs[0].deviceId);
        }
      } catch {
        // Ignore device enumeration errors
      }
    };

    void loadOutputs();
    navigator.mediaDevices.addEventListener('devicechange', loadOutputs);
    return () => {
      active = false;
      navigator.mediaDevices.removeEventListener('devicechange', loadOutputs);
    };
  }, [supportsAudioOutputSwitch, selectedOutputId]);

  // Recover connection / wake state when returning from background on iOS
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setCanPlaybackAudio(room.canPlaybackAudio);
        setConnectionState(room.state);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [room]);

  const handleToggleMic = useCallback(() => {
    setMediaError(null);
    void localParticipant
      .setMicrophoneEnabled(!isMicrophoneEnabled)
      .catch(() => {
        setMediaError(strings.phase0.mediaBlockedMic);
      });
  }, [isMicrophoneEnabled, localParticipant]);

  const handleToggleCamera = useCallback(() => {
    setMediaError(null);
    void localParticipant.setCameraEnabled(!isCameraEnabled).catch(() => {
      setMediaError(strings.phase0.mediaBlockedCam);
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
    setMediaError(null);
    const nextEnabled = !isScreenShareEnabled;
    const options = buildScreenShareOptions(
      videoShareMode ? 'video' : 'text',
      true,
    );
    // Start directly from user tap without any preceding network await
    void localParticipant
      .setScreenShareEnabled(nextEnabled, options)
      .catch(() => {
        // User cancelled the browser picker or permission was denied
      });
  }, [
    isScreenShareEnabled,
    localParticipant,
    someoneElseSharing,
    supportsScreenShare,
    videoShareMode,
  ]);

  const handleStartAudio = useCallback(() => {
    void room.startAudio().then(() => {
      setCanPlaybackAudio(room.canPlaybackAudio);
    });
  }, [room]);

  const handleOutputChange = useCallback(
    (deviceId: string) => {
      setSelectedOutputId(deviceId);
      void room.switchActiveDevice('audiooutput', deviceId).catch(() => {});
    },
    [room],
  );

  const handleEndCall = useCallback(() => {
    void room.disconnect(true);
    onLeave();
  }, [onLeave, room]);

  const remoteParticipants = participants.filter((p) => !p.isLocal);
  const localCameraTrack = cameraTracks.find((t) => t.participant.isLocal);
  const remoteCameraTracks = cameraTracks.filter((t) => !t.participant.isLocal);

  return (
    <div
      className="flex h-[100dvh] w-full flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--color-stage)',
        color: 'var(--color-stage-text)',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingInlineStart: 'env(safe-area-inset-left)',
        paddingInlineEnd: 'env(safe-area-inset-right)',
      }}
    >
      <RoomAudioRenderer />

      {/* Top status bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-[15px] font-semibold">{roomName}</span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[13px]"
            style={{
              backgroundColor: 'var(--color-stage-surface)',
              color: 'var(--color-stage-muted)',
            }}
          >
            {connectionState === ConnectionState.Reconnecting
              ? strings.phase0.reconnecting
              : strings.phase0.connectedCount(participants.length)}
          </span>
          {wakeLockActive && (
            <span
              className="hidden rounded-full px-2.5 py-0.5 text-[13px] sm:inline-block"
              style={{
                backgroundColor: 'var(--color-stage-surface)',
                color: 'var(--color-stage-muted)',
              }}
            >
              {strings.phase0.wakeLockActive}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!canPlaybackAudio && (
            <button
              type="button"
              onClick={handleStartAudio}
              className="flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-[15px] font-medium text-white"
              style={{ backgroundColor: 'var(--color-cobalt)' }}
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>{strings.phase0.tapToHearAudio}</span>
            </button>
          )}

          {supportsAudioOutputSwitch && audioOutputs.length > 1 && (
            <label className="flex items-center gap-2 text-[13px]">
              <span className="sr-only">{strings.phase0.speakerLabel}</span>
              <select
                value={selectedOutputId}
                onChange={(e) => handleOutputChange(e.target.value)}
                aria-label={strings.phase0.speakerLabel}
                className="min-h-[44px] rounded-[14px] px-3 py-1.5 text-[16px]"
                style={{
                  backgroundColor: 'var(--color-stage-surface)',
                  color: 'var(--color-stage-text)',
                }}
              >
                {audioOutputs.map((device) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label || strings.phase0.speakerLabel}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </header>

      {mediaError && (
        <div
          role="alert"
          className="mx-4 mb-2 rounded-[14px] px-4 py-2.5 text-[15px]"
          style={{
            backgroundColor: 'var(--color-red)',
            color: '#ffffff',
          }}
        >
          {mediaError}
        </div>
      )}

      {/* Main call stage */}
      <main className="relative flex min-h-0 flex-1 flex-col gap-3 px-4 pb-2 lg:flex-row">
        {activeScreenTrack ? (
          <>
            <div
              className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px]"
              style={{ backgroundColor: '#0b1020' }}
            >
              <div
                className="px-3 py-2 text-[13px] font-medium"
                style={{
                  backgroundColor: 'var(--color-stage-surface)',
                  color: 'var(--color-stage-text)',
                }}
              >
                {strings.phase0.someoneSharing(
                  activeScreenTrack.participant.isLocal
                    ? strings.phase0.youLabel
                    : activeScreenTrack.participant.name ||
                        activeScreenTrack.participant.identity,
                )}
              </div>
              <VideoTrack
                trackRef={activeScreenTrack}
                className="h-full w-full flex-1 object-contain"
                playsInline
              />
            </div>

            {/* Strip of people beside (PC) or below (iPhone) the shared screen */}
            <div className="flex h-28 shrink-0 gap-2 overflow-x-auto lg:h-full lg:w-64 lg:flex-col lg:overflow-y-auto">
              {remoteParticipants.map((participant) => {
                const track = remoteCameraTracks.find(
                  (t) => t.participant.sid === participant.sid,
                );
                return (
                  <ParticipantTile
                    key={participant.sid}
                    participant={participant}
                    trackRef={track}
                    compact
                  />
                );
              })}
              <ParticipantTile
                participant={localParticipant}
                trackRef={localCameraTrack}
                isLocal
                compact
              />
            </div>
          </>
        ) : (
          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            {remoteParticipants.length === 0 ? (
              <div
                className="flex h-full w-full flex-col items-center justify-center rounded-[14px] p-6 text-center"
                style={{ backgroundColor: 'var(--color-stage-surface)' }}
              >
                <p
                  className="text-[17px]"
                  style={{ color: 'var(--color-stage-muted)' }}
                >
                  {strings.phase0.waitingForOthers}
                </p>
              </div>
            ) : (
              <div
                className={`grid h-full w-full gap-3 ${
                  remoteParticipants.length === 1
                    ? 'grid-cols-1'
                    : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {remoteParticipants.map((participant) => {
                  const track = remoteCameraTracks.find(
                    (t) => t.participant.sid === participant.sid,
                  );
                  return (
                    <ParticipantTile
                      key={participant.sid}
                      participant={participant}
                      trackRef={track}
                    />
                  );
                })}
              </div>
            )}

            {/* Local preview corner tile */}
            <div className="absolute bottom-3 end-3 z-10 h-36 w-28 overflow-hidden rounded-[14px] shadow-lg sm:h-40 sm:w-56">
              <ParticipantTile
                participant={localParticipant}
                trackRef={localCameraTrack}
                isLocal
              />
            </div>
          </div>
        )}
      </main>

      {/* Call controls bar */}
      <footer className="flex flex-col items-center gap-2 px-4 py-3">
        {supportsScreenShare ? (
          <label className="flex min-h-[32px] cursor-pointer items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={videoShareMode}
              onChange={(e) => setVideoShareMode(e.target.checked)}
              className="h-4 w-4 accent-[#2B4BF2]"
            />
            <span style={{ color: 'var(--color-stage-muted)' }}>
              {strings.phase0.shareVideoMode}
            </span>
          </label>
        ) : (
          <p
            className="text-center text-[13px]"
            style={{ color: 'var(--color-stage-muted)' }}
          >
            {strings.phase0.shareUnsupported}
          </p>
        )}

        <div className="flex items-center justify-center gap-3">
          <ControlButton
            onClick={handleToggleMic}
            active={isMicrophoneEnabled}
            label={
              isMicrophoneEnabled ? strings.phase0.micOn : strings.phase0.micOff
            }
            icon={
              isMicrophoneEnabled ? (
                <Mic className="h-5 w-5" aria-hidden="true" />
              ) : (
                <MicOff className="h-5 w-5" aria-hidden="true" />
              )
            }
          />

          <ControlButton
            onClick={handleToggleCamera}
            active={isCameraEnabled}
            label={
              isCameraEnabled ? strings.phase0.camOn : strings.phase0.camOff
            }
            icon={
              isCameraEnabled ? (
                <Video className="h-5 w-5" aria-hidden="true" />
              ) : (
                <VideoOff className="h-5 w-5" aria-hidden="true" />
              )
            }
          />

          {supportsScreenShare && (
            <ControlButton
              onClick={handleToggleScreenShare}
              active={!isScreenShareEnabled}
              highlighted={isScreenShareEnabled}
              disabled={someoneElseSharing}
              label={
                isScreenShareEnabled
                  ? strings.phase0.shareStop
                  : strings.phase0.shareStart
              }
              title={
                someoneElseSharing
                  ? strings.phase0.shareAlreadyActive
                  : undefined
              }
              icon={
                isScreenShareEnabled ? (
                  <MonitorOff className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Monitor className="h-5 w-5" aria-hidden="true" />
                )
              }
            />
          )}

          <button
            type="button"
            onClick={handleEndCall}
            aria-label={strings.phase0.leaveButton}
            className="flex h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium text-white transition-transform active:scale-95"
            style={{ backgroundColor: 'var(--color-red)' }}
          >
            <PhoneOff className="h-5 w-5" aria-hidden="true" />
            <span className="hidden sm:inline">
              {strings.phase0.leaveButton}
            </span>
          </button>
        </div>
      </footer>
    </div>
  );
}

interface ParticipantTileProps {
  participant: Participant;
  trackRef: ReturnType<typeof useTracks>[number] | undefined;
  isLocal?: boolean;
  compact?: boolean;
}

function ParticipantTile({
  participant,
  trackRef,
  isLocal = false,
  compact = false,
}: ParticipantTileProps) {
  const isSpeaking = participant.isSpeaking;
  const label = isLocal
    ? strings.phase0.youLabel
    : participant.name || participant.identity;

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-[14px] transition-shadow ${
        compact ? 'h-full w-36 shrink-0 lg:h-40 lg:w-full' : 'h-full w-full'
      }`}
      style={{
        backgroundColor: 'var(--color-stage-surface)',
        boxShadow: isSpeaking
          ? '0 0 0 3px var(--color-mango), 0 0 24px rgba(255, 180, 46, 0.45)'
          : 'none',
      }}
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
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#2b3663] text-[22px] font-semibold text-white">
          {label.slice(0, 1).toUpperCase()}
        </div>
      )}

      <span className="absolute bottom-2 start-2 rounded-full bg-black/55 px-2.5 py-0.5 text-[13px] text-white">
        {label}
      </span>
    </div>
  );
}

interface ControlButtonProps {
  onClick: () => void;
  active: boolean;
  highlighted?: boolean;
  disabled?: boolean;
  label: string;
  title?: string;
  icon: React.ReactNode;
}

function ControlButton({
  onClick,
  active,
  highlighted = false,
  disabled = false,
  label,
  title,
  icon,
}: ControlButtonProps) {
  const background = highlighted
    ? 'var(--color-cobalt)'
    : active
      ? 'var(--color-stage-surface)'
      : '#3b4466';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={title ?? label}
      className="flex h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium text-white transition-transform active:scale-95 disabled:opacity-45"
      style={{ backgroundColor: background }}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
