interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = 'h-5 w-full' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[14px] bg-[var(--color-surface-subtle)] ${className}`}
    />
  );
}
