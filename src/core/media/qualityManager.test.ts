import { describe, expect, it } from 'vitest';
import { QualityManager } from './qualityManager';

describe('QualityManager', () => {
  it('downgrades camera after 6s poor network, pauses non-speakers at 16s, proposes audio-only at 26s, and recovers after 20s stable', () => {
    const mgr = new QualityManager('auto');
    const bad = { rttMs: 380, packetLossPct: 7.5 };

    // 2s, 4s -> no downgrade yet
    expect(mgr.evaluate(bad, 2).cameraProfile).toBe('auto');
    expect(mgr.evaluate(bad, 2).cameraProfile).toBe('auto');

    // 6s -> lowers camera one level to saver
    const at6s = mgr.evaluate(bad, 2);
    expect(at6s.cameraProfile).toBe('saver');
    expect(at6s.pauseNonSpeakerVideos).toBe(false);

    // 8s..14s
    for (let i = 0; i < 4; i += 1) mgr.evaluate(bad, 2);
    // 16s -> pauses incoming non-speaker videos
    const at16s = mgr.evaluate(bad, 2);
    expect(at16s.pauseNonSpeakerVideos).toBe(true);
    expect(at16s.proposeAudioOnly).toBe(false);

    // 18s..24s
    for (let i = 0; i < 4; i += 1) mgr.evaluate(bad, 2);
    // 26s -> proposes audio-only
    expect(mgr.evaluate(bad, 2).proposeAudioOnly).toBe(true);

    // 20 stable seconds -> recovers one level at a time
    const good = { rttMs: 45, packetLossPct: 0.2 };
    for (let i = 0; i < 9; i += 1) mgr.evaluate(good, 2);
    expect(mgr.evaluate(good, 2).proposeAudioOnly).toBe(false);
    expect(mgr.evaluate(good, 2).pauseNonSpeakerVideos).toBe(true);

    for (let i = 0; i < 9; i += 1) mgr.evaluate(good, 2);
    expect(mgr.evaluate(good, 2).pauseNonSpeakerVideos).toBe(false);
  });

  it('turns off blur first, then lowers fps when CPU limited', () => {
    const mgr = new QualityManager('auto');
    const cpu = {
      rttMs: 40,
      packetLossPct: 0,
      qualityLimitationReason: 'cpu' as const,
    };

    mgr.evaluate(cpu, 2);
    const step1 = mgr.evaluate(cpu, 2);
    expect(step1.disableBlur).toBe(true);
    expect(step1.lowerFps).toBe(false);

    mgr.evaluate(cpu, 2);
    const step2 = mgr.evaluate(cpu, 2);
    expect(step2.lowerFps).toBe(true);
  });
});
