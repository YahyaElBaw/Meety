export type MeetingLayoutMode = 'auto' | 'grid' | 'speaker';

export interface RaisedHandEntry {
  identity: string;
  name: string;
  raisedAt: number;
}

export function getGridPageSize(isMobile: boolean): number {
  return isMobile ? 4 : 9;
}

export function paginateItems<T>(
  items: T[],
  pageIndex: number,
  pageSize: number,
): { pageItems: T[]; totalPages: number; safePage: number } {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(0, pageIndex), totalPages - 1);
  const start = safePage * pageSize;
  return {
    pageItems: items.slice(start, start + pageSize),
    totalPages,
    safePage,
  };
}

export function resolveEffectiveLayout(
  mode: MeetingLayoutMode,
  participantCount: number,
  hasScreenShare: boolean,
): 'screenshare' | 'speaker' | 'grid' {
  if (hasScreenShare) return 'screenshare';
  if (mode === 'grid') return 'grid';
  if (mode === 'speaker') return 'speaker';
  // Auto: one large with 2 people, grid with 3 or more
  return participantCount <= 2 ? 'speaker' : 'grid';
}

export function upsertRaisedHand(
  queue: RaisedHandEntry[],
  entry: RaisedHandEntry,
  raised: boolean,
): RaisedHandEntry[] {
  const filtered = queue.filter((q) => q.identity !== entry.identity);
  if (!raised) return filtered;
  return [...filtered, entry].sort((a, b) => a.raisedAt - b.raisedAt);
}
