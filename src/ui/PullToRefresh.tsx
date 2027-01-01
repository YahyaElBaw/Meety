import { type ReactNode, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

const THRESHOLD_PX = 64;
const MAX_PULL_PX = 88;

export function PullToRefresh({
  onRefresh,
  disabled = false,
  className = '',
  children,
}: PullToRefreshProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const pullingRef = useRef(false);

  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (disabled || refreshing) return;
    const el = containerRef.current;
    if (!el || el.scrollTop > 0) return;
    const touch = e.touches[0];
    if (!touch) return;
    startYRef.current = touch.clientY;
    startXRef.current = touch.clientX;
    pullingRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (disabled || refreshing || startYRef.current === null || startXRef.current === null) {
      return;
    }
    const el = containerRef.current;
    if (!el || el.scrollTop > 0) {
      startYRef.current = null;
      setPullDistance(0);
      return;
    }
    const touch = e.touches[0];
    if (!touch) return;
    const dy = touch.clientY - startYRef.current;
    const dx = touch.clientX - startXRef.current;
    if (!pullingRef.current) {
      if (dy <= 6 || Math.abs(dy) < Math.abs(dx)) {
        return;
      }
      pullingRef.current = true;
    }
    if (dy > 0) {
      const damped = Math.min(MAX_PULL_PX, Math.round(dy * 0.5));
      setPullDistance(damped);
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = () => {
    if (!pullingRef.current) {
      startYRef.current = null;
      startXRef.current = null;
      return;
    }
    pullingRef.current = false;
    startYRef.current = null;
    startXRef.current = null;

    if (pullDistance >= THRESHOLD_PX && !refreshing && !disabled) {
      setRefreshing(true);
      setPullDistance(48);
      void onRefresh().finally(() => {
        setRefreshing(false);
        setPullDistance(0);
      });
    } else {
      setPullDistance(0);
    }
  };

  const ready = pullDistance >= THRESHOLD_PX;

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className={className}
    >
      <div
        aria-live="polite"
        className="flex items-center justify-center overflow-hidden transition-[height,opacity] duration-150 ease-out"
        style={{
          height: `${pullDistance}px`,
          opacity: pullDistance > 8 ? 1 : 0,
        }}
      >
        <div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--color-text-muted)] shadow-xs">
          <RefreshCw
            className={`h-3.5 w-3.5 text-[var(--color-cobalt)] transition-transform ${
              refreshing ? 'animate-spin' : ready ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
          <span>
            {refreshing
              ? 'Refreshing…'
              : ready
                ? 'Release to refresh'
                : 'Pull to refresh'}
          </span>
        </div>
      </div>

      {children}
    </div>
  );
}
