export interface ConnectionStatsSnapshot {
  resolution: string;
  fps: number | null;
  bitrateKbps: number | null;
  packetLossPct: number | null;
  rttMs: number | null;
  codec: string;
  relayed: boolean;
  timestampIso: string;
}

export interface PreviousByteSample {
  bytes: number;
  timestampMs: number;
}

export function extractConnectionStats(
  reports: RTCStatsReport[],
  prevSample?: PreviousByteSample,
): {
  snapshot: ConnectionStatsSnapshot;
  nextSample: PreviousByteSample | undefined;
} {
  let width = 0;
  let height = 0;
  let fps: number | null = null;
  let totalBytes = 0;
  let latestTimestampMs = 0;
  let packetsLost = 0;
  let packetsTotal = 0;
  let rttMs: number | null = null;
  let codec = 'vp8';
  let relayed = false;

  const codecMap = new Map<string, string>();
  const candidateMap = new Map<string, string>();

  for (const report of reports) {
    report.forEach((stat) => {
      if (stat.type === 'codec' && typeof stat.mimeType === 'string') {
        const name = stat.mimeType.split('/')[1] ?? stat.mimeType;
        codecMap.set(stat.id, name.toLowerCase());
      }
      if (
        (stat.type === 'local-candidate' || stat.type === 'remote-candidate') &&
        typeof stat.candidateType === 'string'
      ) {
        candidateMap.set(stat.id, stat.candidateType);
      }
    });
  }

  for (const report of reports) {
    report.forEach((stat) => {
      if (stat.type === 'candidate-pair' && stat.state === 'succeeded') {
        if (typeof stat.currentRoundTripTime === 'number') {
          rttMs = Math.round(stat.currentRoundTripTime * 1000);
        }
        if (typeof stat.localCandidateId === 'string') {
          const cType = candidateMap.get(stat.localCandidateId);
          if (cType === 'relay') relayed = true;
        }
      }

      if (stat.type === 'outbound-rtp' && stat.kind === 'video') {
        if (typeof stat.frameWidth === 'number' && stat.frameWidth > width) {
          width = stat.frameWidth;
          height = typeof stat.frameHeight === 'number' ? stat.frameHeight : 0;
        }
        if (typeof stat.framesPerSecond === 'number') {
          fps = Math.round(stat.framesPerSecond);
        }
        if (typeof stat.bytesSent === 'number') {
          totalBytes += stat.bytesSent;
          latestTimestampMs = Math.max(latestTimestampMs, stat.timestamp);
        }
        if (typeof stat.codecId === 'string') {
          codec = codecMap.get(stat.codecId) ?? codec;
        }
      }

      if (stat.type === 'inbound-rtp') {
        if (typeof stat.packetsLost === 'number') {
          packetsLost += Math.max(0, stat.packetsLost);
        }
        if (typeof stat.packetsReceived === 'number') {
          packetsTotal += Math.max(0, stat.packetsReceived);
        }
      }
    });
  }

  let bitrateKbps: number | null = null;
  let nextSample: PreviousByteSample | undefined;
  if (totalBytes > 0 && latestTimestampMs > 0) {
    nextSample = { bytes: totalBytes, timestampMs: latestTimestampMs };
    if (prevSample && latestTimestampMs > prevSample.timestampMs) {
      const deltaBytes = Math.max(0, totalBytes - prevSample.bytes);
      const deltaSec = (latestTimestampMs - prevSample.timestampMs) / 1000;
      bitrateKbps = Math.round((deltaBytes * 8) / deltaSec / 1000);
    }
  }

  const totalWithLost = packetsTotal + packetsLost;
  const packetLossPct =
    totalWithLost > 0
      ? Number(((packetsLost / totalWithLost) * 100).toFixed(1))
      : null;

  return {
    snapshot: {
      resolution: width > 0 && height > 0 ? `${width}×${height}` : '—',
      fps,
      bitrateKbps,
      packetLossPct,
      rttMs,
      codec,
      relayed,
      timestampIso: new Date().toISOString(),
    },
    nextSample,
  };
}
