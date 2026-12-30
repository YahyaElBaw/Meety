import {
  VideoPresets,
  type RoomOptions,
  type ScreenShareCaptureOptions,
} from 'livekit-client';
import type { ScreenShareQuality } from './types';

export function buildRoomOptions(): RoomOptions {
  return {
    adaptiveStream: true,
    dynacast: true,
    audioCaptureDefaults: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
    videoCaptureDefaults: {
      resolution: VideoPresets.h720.resolution,
    },
    publishDefaults: {
      simulcast: true,
      videoEncoding: VideoPresets.h720.encoding,
    },
  };
}

export function buildScreenShareOptions(
  quality: ScreenShareQuality,
  includeTabAudio: boolean,
): ScreenShareCaptureOptions {
  const maxFramerate = quality === 'video' ? 30 : 15;
  return {
    audio: includeTabAudio,
    resolution: {
      width: 1920,
      height: 1080,
      frameRate: maxFramerate,
    },
    contentHint: quality === 'video' ? 'motion' : 'detail',
  };
}
