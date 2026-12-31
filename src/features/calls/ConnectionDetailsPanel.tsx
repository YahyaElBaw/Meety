import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import type { Room } from 'livekit-client';
import { Copy, X } from 'lucide-react';
import {
  extractConnectionStats,
  type ConnectionStatsSnapshot,
  type PreviousByteSample,
} from '../../core/media/statsCollector';
import { strings } from '../../strings/en';
import { Button } from '../../ui/Button';

interface ConnectionDetailsPanelProps {
  open: boolean;
  room: Room;
  onClose: () => void;
}

export function ConnectionDetailsPanel({
  open,
  room,
  onClose,
}: ConnectionDetailsPanelProps) {
  const [stats, setStats] = useState<ConnectionStatsSnapshot | null>(null);
  const [copied, setCopied] = useState(false);
  const prevSampleRef = useRef<PreviousByteSample | undefined>(undefined);

  useEffect(() => {
    if (!open) return;

    const poll = async () => {
      try {
        const reports: RTCStatsReport[] = [];
        for (const pub of room.localParticipant.videoTrackPublications.values()) {
          if (pub.track) {
            const report = await pub.track.getRTCStatsReport();
            if (report) reports.push(report);
          }
        }
        for (const p of room.remoteParticipants.values()) {
          for (const pub of p.audioTrackPublications.values()) {
            if (pub.track) {
              const report = await pub.track.getRTCStatsReport();
              if (report) reports.push(report);
            }
          }
        }

        if (reports.length > 0) {
          const { snapshot, nextSample } = extractConnectionStats(
            reports,
            prevSampleRef.current,
          );
          prevSampleRef.current = nextSample;
          setStats(snapshot);
        }
      } catch {
        // Ignore transient stats errors
      }
    };

    void poll();
    const id = window.setInterval(() => void poll(), 2000);
    return () => window.clearInterval(id);
  }, [open, room]);

  const handleCopy = async () => {
    if (!stats) return;
    const report = {
      resolution: stats.resolution,
      fps: stats.fps,
      bitrateKbps: stats.bitrateKbps,
      packetLossPct: stats.packetLossPct,
      rttMs: stats.rttMs,
      codec: stats.codec,
      relayed: stats.relayed,
      timestamp: stats.timestampIso,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-[14px] bg-[var(--color-surface)] p-5 text-[var(--color-text)] shadow-xl">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-[17px] font-semibold">
              {strings.calls.connectionDetails}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={strings.common.cancel}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--color-surface-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 text-[14px]">
            <div>
              <dt className="text-[12px] text-[var(--color-text-muted)]">
                Resolution
              </dt>
              <dd className="font-semibold tabular-nums">
                {stats?.resolution ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--color-text-muted)]">
                Frame rate
              </dt>
              <dd className="font-semibold tabular-nums">
                {stats?.fps !== null && stats?.fps !== undefined
                  ? `${stats.fps} fps`
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--color-text-muted)]">
                Bitrate
              </dt>
              <dd className="font-semibold tabular-nums">
                {stats?.bitrateKbps !== null && stats?.bitrateKbps !== undefined
                  ? `${stats.bitrateKbps} kbps`
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--color-text-muted)]">
                Packet loss
              </dt>
              <dd className="font-semibold tabular-nums">
                {stats?.packetLossPct !== null &&
                stats?.packetLossPct !== undefined
                  ? `${stats.packetLossPct}%`
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--color-text-muted)]">
                Round trip
              </dt>
              <dd className="font-semibold tabular-nums">
                {stats?.rttMs !== null && stats?.rttMs !== undefined
                  ? `${stats.rttMs} ms`
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--color-text-muted)]">
                Codec / Path
              </dt>
              <dd className="font-semibold uppercase">
                {stats ? `${stats.codec} · ${stats.relayed ? 'Relay' : 'Direct'}` : '—'}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex justify-end">
            <Button
              type="button"
              variant="secondary"
              disabled={!stats}
              onClick={() => void handleCopy()}
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>
                {copied ? strings.calls.reportCopied : strings.calls.copyReport}
              </span>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
