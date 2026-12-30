import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={`rounded-[14px] bg-[var(--color-surface)] p-5 ${className}`}
    >
      {children}
    </div>
  );
}
