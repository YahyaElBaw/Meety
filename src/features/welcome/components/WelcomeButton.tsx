import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type WelcomeButtonVariant = 'primary' | 'secondary' | 'quiet';
export type WelcomeButtonSize = 'medium' | 'large';

interface WelcomeButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: WelcomeButtonVariant;
  size?: WelcomeButtonSize;
  loading?: boolean;
  children: ReactNode;
}

const SIZE_CLASSES: Record<WelcomeButtonSize, string> = {
  medium: 'min-h-[44px] h-[44px] px-5 text-[15px]',
  large: 'min-h-[52px] h-[52px] px-6 text-[16px]',
};

const VARIANT_CLASSES: Record<WelcomeButtonVariant, string> = {
  primary:
    'bg-[var(--color-cobalt)] text-white hover:bg-[var(--color-welcome-primary-hover)]',
  secondary:
    'border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)] text-[var(--color-welcome-text)] hover:bg-[var(--color-welcome-bg-soft)]',
  quiet:
    'bg-transparent text-[var(--color-welcome-text)] hover:bg-[var(--color-welcome-bg-soft)]',
};

export function WelcomeButton({
  variant = 'primary',
  size = 'medium',
  loading = false,
  disabled = false,
  className = '',
  children,
  ...props
}: WelcomeButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`relative inline-flex cursor-pointer items-center justify-center gap-2 rounded-[12px] font-medium whitespace-nowrap transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)] disabled:cursor-not-allowed disabled:opacity-55 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      <span className={loading ? 'invisible inline-flex items-center gap-2' : 'inline-flex items-center gap-2'}>
        {children}
      </span>
      {loading ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" strokeWidth={1.75} />
          <span className="sr-only">Loading</span>
        </span>
      ) : null}
    </button>
  );
}
