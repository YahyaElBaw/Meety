import { describe, expect, it } from 'vitest';
import { VideoPresets } from 'livekit-client';
import {
  buildAudioCaptureDefaults,
  buildPublishDefaults,
  buildRoomOptions,
  buildScreenShareOptions,
  DEFAULT_MEDIA_PREFERENCES,
  getReceivedVideoTargetHeight,
  resolveEffectiveCameraPreset,
} from './quality';

describe('media/quality', () => {
  it('caps Full HD to PC 2-person calls and falls back to 720p on phone or 3+ people', () => {
    expect(
      resolveEffectiveCameraPreset({
        cameraProfile: 'fullhd',
        isMobile: false,
        participantCount: 2,
      }),
    ).toBe(VideoPresets.h1080);

    expect(
      resolveEffectiveCameraPreset({
        cameraProfile: 'fullhd',
        isMobile: true,
        participantCount: 2,
      }),
    ).toBe(VideoPresets.h720);

    expect(
      resolveEffectiveCameraPreset({
        cameraProfile: 'fullhd',
        isMobile: false,
        participantCount: 3,
      }),
    ).toBe(VideoPresets.h720);

    expect(
      resolveEffectiveCameraPreset({
        cameraProfile: 'saver',
        isMobile: false,
        participantCount: 2,
      }),
    ).toBe(VideoPresets.h360);
  });

  it('configures VP8, simulcast layers, RED, and DTX by default', () => {
    const opts = buildRoomOptions();
    expect(opts.adaptiveStream).toBe(true);
    expect(opts.dynacast).toBe(true);
    expect(opts.publishDefaults?.videoCodec).toBe('vp8');
    expect(opts.publishDefaults?.simulcast).toBe(true);
    expect(opts.publishDefaults?.red).toBe(true);
    expect(opts.publishDefaults?.dtx).toBe(true);
    expect(opts.publishDefaults?.videoSimulcastLayers).toEqual([
      VideoPresets.h180,
      VideoPresets.h360,
    ]);
  });

  it('disables AEC, NS, RED, and DTX in original sound mode', () => {
    const audio = buildAudioCaptureDefaults({
      soundMode: 'original',
      reduceBackgroundNoise: true,
    });
    expect(audio.echoCancellation).toBe(false);
    expect(audio.noiseSuppression).toBe(false);
    expect(audio.autoGainControl).toBe(false);
    expect(audio.channelCount).toBe(2);

    const pub = buildPublishDefaults({
      ...DEFAULT_MEDIA_PREFERENCES,
      soundMode: 'original',
    });
    expect(pub.red).toBe(false);
    expect(pub.dtx).toBe(false);
  });

  it('configures screen share modes and 5+ grid tile height cap', () => {
    const text = buildScreenShareOptions('text', true);
    expect(text.resolution?.frameRate).toBe(15);
    expect(text.contentHint).toBe('detail');

    const video = buildScreenShareOptions('video', false);
    expect(video.resolution?.frameRate).toBe(30);
    expect(video.contentHint).toBe('motion');

    expect(getReceivedVideoTargetHeight(5, false)).toBe(360);
    expect(getReceivedVideoTargetHeight(5, true)).toBe(720);
  });
});
