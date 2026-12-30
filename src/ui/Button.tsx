import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--color-cobalt)] text-white hover:bg-[var(--color-cobalt-hover)]',
  secondary:
    'bg-[var(--color-surface-subtle)] text-[var(--color-text)] hover:opacity-90',
  danger: 'bg-[var(--color-red)] text-white hover:opacity-90',
  ghost:
    'bg-transparent text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)]',
};

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[14px] px-4 py-2.5 text-[15px] font-medium transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)] disabled:cursor-not-allowed disabled:opacity-55 ${VARIANT_STYLES[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
