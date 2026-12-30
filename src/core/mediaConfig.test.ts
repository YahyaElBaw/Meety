import { describe, expect, it } from 'vitest';
import { buildRoomOptions, buildScreenShareOptions } from './mediaConfig';

describe('mediaConfig', () => {
  it('enables adaptiveStream, dynacast, simulcast, and audio processing', () => {
    const opts = buildRoomOptions();
    expect(opts.adaptiveStream).toBe(true);
    expect(opts.dynacast).toBe(true);
    expect(opts.publishDefaults?.simulcast).toBe(true);
    expect(opts.audioCaptureDefaults?.echoCancellation).toBe(true);
    expect(opts.audioCaptureDefaults?.noiseSuppression).toBe(true);
    expect(opts.audioCaptureDefaults?.autoGainControl).toBe(true);
  });

  it('uses 1080p at 15fps for readable text and 30fps for video mode', () => {
    const textMode = buildScreenShareOptions('text', true);
    expect(textMode.resolution).toEqual({
      width: 1920,
      height: 1080,
      frameRate: 15,
    });
    expect(textMode.contentHint).toBe('detail');
    expect(textMode.audio).toBe(true);

    const videoMode = buildScreenShareOptions('video', false);
    expect(videoMode.resolution).toEqual({
      width: 1920,
      height: 1080,
      frameRate: 30,
    });
    expect(videoMode.contentHint).toBe('motion');
    expect(videoMode.audio).toBe(false);
  });
});
