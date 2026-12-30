import { APP_NAME } from '../core/config';

interface BrandLogoProps {
  variant?: 'icon' | 'wordmark';
  className?: string;
}

export function BrandLogo({
  variant = 'icon',
  className = '',
}: BrandLogoProps) {
  if (variant === 'wordmark') {
    return (
      <div className={`inline-flex items-center gap-2.5 ${className}`}>
        <img
          src="/app-icon.jpeg"
          alt=""
          className="h-9 w-9 rounded-[10px] object-cover"
        />
        <span className="text-[22px] font-bold tracking-tight text-[var(--color-text)]">
          {APP_NAME}
        </span>
      </div>
    );
  }

  return (
    <img
      src="/app-icon.jpeg"
      alt={APP_NAME}
      className={`h-10 w-10 rounded-[12px] object-cover ${className}`}
    />
  );
}
