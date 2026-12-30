import { useQuery } from '@tanstack/react-query';
import { Phone, PhoneIncoming, PhoneMissed, PhoneOutgoing, Video } from 'lucide-react';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { Skeleton } from '../../ui/Skeleton';
import { invokeAuthedApi } from '../auth/supabase';

interface CallHistoryItem {
  id: string;
  conversationId: string;
  type: 'audio' | 'video';
  status: 'ringing' | 'active' | 'ended' | 'missed' | 'declined' | 'cancelled';
  startedBy: string;
  createdAt: string;
  answeredAt: string | null;
  endedAt: string | null;
  peer: {
    id: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

interface CallsHistoryViewProps {
  currentUserId: string;
  onCallBack: (item: CallHistoryItem) => void;
}

export function CallsHistoryView({
  currentUserId,
  onCallBack,
}: CallsHistoryViewProps) {
  const historyQuery = useQuery<{ calls: CallHistoryItem[] }>({
    queryKey: ['calls-history'],
    queryFn: () => invokeAuthedApi<{ calls: CallHistoryItem[] }>('calls-history', {}),
  });

  const calls = historyQuery.data?.calls ?? [];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <h1 className="text-[22px] font-semibold tracking-tight">
        {strings.calls.historyTitle}
      </h1>

      {historyQuery.isLoading ? (
        <Card className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </Card>
      ) : calls.length === 0 ? (
        <EmptyState
          icon={<Phone className="h-6 w-6" aria-hidden="true" />}
          title={strings.calls.historyEmptyTitle}
          description={strings.calls.historyEmptyBody}
        />
      ) : (
        <Card className="flex flex-col gap-2">
          {calls.map((item) => {
            const isOutgoing = item.startedBy === currentUserId;
            const isMissed = item.status === 'missed' || item.status === 'declined';
            const statusText =
              item.status === 'missed'
                ? strings.calls.missedLabel
                : item.status === 'declined'
                  ? strings.calls.declinedLabel
                  : item.status === 'cancelled'
                    ? strings.calls.cancelledLabel
                    : isOutgoing
                      ? strings.calls.outgoingLabel
                      : strings.calls.incomingLabel;

            return (
              <div
                key={item.id}
                className="flex min-h-[56px] items-center justify-between gap-3 rounded-[14px] px-2 py-2 hover:bg-[var(--color-surface-subtle)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    src={item.peer.avatarUrl}
                    name={item.peer.displayName}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium">
                      {item.peer.displayName}
                    </p>
                    <div className="flex items-center gap-1.5 text-[13px] text-[var(--color-text-muted)]">
                      {isMissed ? (
                        <PhoneMissed className="h-3.5 w-3.5 text-[var(--color-red)]" />
                      ) : isOutgoing ? (
                        <PhoneOutgoing className="h-3.5 w-3.5 text-[var(--color-green)]" />
                      ) : (
                        <PhoneIncoming className="h-3.5 w-3.5 text-[var(--color-cobalt)]" />
                      )}
                      <span>{statusText}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onCallBack(item)}
                  aria-label={
                    item.type === 'video'
                      ? strings.calls.videoCallLabel
                      : strings.calls.audioCallLabel
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-surface-subtle)] text-[var(--color-cobalt)]"
                >
                  {item.type === 'video' ? (
                    <Video className="h-5 w-5" />
                  ) : (
                    <Phone className="h-5 w-5" />
                  )}
                </button>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
