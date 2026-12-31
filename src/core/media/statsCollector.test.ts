import { describe, expect, it } from 'vitest';
import { extractConnectionStats } from './statsCollector';

describe('statsCollector', () => {
  it('extracts resolution, fps, bitrate, loss, RTT, codec, and relay status without personal data', () => {
    const fakeReport = new Map<string, Record<string, unknown>>([
      ['codec-1', { id: 'codec-1', type: 'codec', mimeType: 'video/VP8' }],
      [
        'cand-1',
        { id: 'cand-1', type: 'local-candidate', candidateType: 'relay' },
      ],
      [
        'pair-1',
        {
          id: 'pair-1',
          type: 'candidate-pair',
          state: 'succeeded',
          currentRoundTripTime: 0.084,
          localCandidateId: 'cand-1',
        },
      ],
      [
        'out-1',
        {
          id: 'out-1',
          type: 'outbound-rtp',
          kind: 'video',
          frameWidth: 1280,
          frameHeight: 720,
          framesPerSecond: 29.8,
          bytesSent: 500_000,
          timestamp: 3000,
          codecId: 'codec-1',
        },
      ],
      [
        'in-1',
        {
          id: 'in-1',
          type: 'inbound-rtp',
          packetsReceived: 980,
          packetsLost: 20,
        },
      ],
    ]) as unknown as RTCStatsReport;

    const { snapshot } = extractConnectionStats([fakeReport], {
      bytes: 250_000,
      timestampMs: 1000,
    });

    expect(snapshot.resolution).toBe('1280×720');
    expect(snapshot.fps).toBe(30);
    expect(snapshot.bitrateKbps).toBe(1000);
    expect(snapshot.packetLossPct).toBe(2);
    expect(snapshot.rttMs).toBe(84);
    expect(snapshot.codec).toBe('vp8');
    expect(snapshot.relayed).toBe(true);
  });
});
