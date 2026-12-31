import {
  VideoPresets,
  type AudioCaptureOptions,
  type RoomOptions,
  type ScreenShareCaptureOptions,
  type TrackPublishDefaults,
  type VideoCaptureOptions,
} from 'livekit-client';
import {
  DEFAULT_MEDIA_PREFERENCES,
  type CameraQualityProfile,
  type MediaQualityPreferences,
  type ScreenShareMode,
  type SoundMode,
} from './types';

export { DEFAULT_MEDIA_PREFERENCES };
export type {
  CameraQualityProfile,
  MediaQualityPreferences,
  ScreenShareMode,
  SoundMode,
};

export function resolveEffectiveCameraPreset(
  prefs: Pick<
    MediaQualityPreferences,
    'cameraProfile' | 'isMobile' | 'participantCount'
  >,
) {
  if (prefs.cameraProfile === 'saver') {
    return VideoPresets.h360;
  }
  if (
    prefs.cameraProfile === 'fullhd' &&
    !prefs.isMobile &&
    prefs.participantCount <= 2
  ) {
    return VideoPresets.h1080;
  }
  return VideoPresets.h720;
}

export function buildAudioCaptureDefaults(
  prefs: Pick<MediaQualityPreferences, 'soundMode' | 'reduceBackgroundNoise'>,
): AudioCaptureOptions {
  if (prefs.soundMode === 'original') {
    return {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 2,
    };
  }
  return {
    echoCancellation: true,
    noiseSuppression: prefs.reduceBackgroundNoise,
    autoGainControl: true,
  };
}

export function buildVideoCaptureDefaults(
  prefs: Pick<
    MediaQualityPreferences,
    'cameraProfile' | 'isMobile' | 'participantCount'
  >,
  deviceId?: string,
): VideoCaptureOptions {
  const preset = resolveEffectiveCameraPreset(prefs);
  return {
    resolution: {
      width: preset.resolution.width,
      height: preset.resolution.height,
      frameRate: 30,
    },
    facingMode: 'user',
    ...(deviceId ? { deviceId: { ideal: deviceId } } : {}),
  };
}

export function buildPublishDefaults(
  prefs: MediaQualityPreferences,
): TrackPublishDefaults {
  const preset = resolveEffectiveCameraPreset(prefs);
  const isOriginalAudio = prefs.soundMode === 'original';

  return {
    simulcast: true,
    videoCodec: 'vp8',
    videoEncoding: preset.encoding,
    videoSimulcastLayers: [VideoPresets.h180, VideoPresets.h360],
    red: !isOriginalAudio,
    dtx: !isOriginalAudio,
    screenShareEncoding:
      prefs.screenShareMode === 'video'
        ? { maxBitrate: 2_500_000, maxFramerate: 30 }
        : { maxBitrate: 1_500_000, maxFramerate: 15 },
    screenShareSimulcastLayers: [VideoPresets.h360],
    degradationPreference:
      prefs.screenShareMode === 'video' ? 'balanced' : 'maintain-resolution',
    ...(prefs.useVp9ScreenShare
      ? {
          videoCodec: 'vp8',
          backupCodec: { codec: 'vp8' },
        }
      : {}),
  };
}

export function buildRoomOptions(
  prefs: MediaQualityPreferences = DEFAULT_MEDIA_PREFERENCES,
): RoomOptions {
  return {
    adaptiveStream: true,
    dynacast: true,
    videoCaptureDefaults: buildVideoCaptureDefaults(prefs),
    audioCaptureDefaults: buildAudioCaptureDefaults(prefs),
    publishDefaults: buildPublishDefaults(prefs),
  };
}

export function buildScreenShareOptions(
  mode: ScreenShareMode,
  includeTabAudio: boolean,
): ScreenShareCaptureOptions {
  const maxFramerate = mode === 'video' ? 30 : 15;
  return {
    audio: includeTabAudio,
    resolution: {
      width: 1920,
      height: 1080,
      frameRate: maxFramerate,
    },
    contentHint: mode === 'video' ? 'motion' : 'detail',
  };
}

export function getReceivedVideoTargetHeight(
  participantCount: number,
  isLargeTile: boolean,
): number {
  if (participantCount >= 5 && !isLargeTile) {
    return VideoPresets.h360.resolution.height;
  }
  return VideoPresets.h720.resolution.height;
}
