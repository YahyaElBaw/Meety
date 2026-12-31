import { APP_NAME } from '../core/config';

interface BrandLogoProps {
  variant?: 'icon' | 'wordmark';
  className?: string;
}

function MeetyMarkSvg({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="64" height="64" rx="16" fill="#2B4BF2" />
      <path
        d="M15 44V30c0-6.627 5.373-12 12-12s12 5.373 12 12v14"
        stroke="#FFFFFF"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M32 44V30c0-6.627 5.373-12 12-12s12 5.373 12 12v14"
        stroke="#FFFFFF"
        strokeOpacity="0.88"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <circle cx="44" cy="13" r="4.5" fill="#FFB42E" />
    </svg>
  );
}

export function BrandLogo({
  variant = 'icon',
  className = '',
}: BrandLogoProps) {
  if (variant === 'wordmark') {
    return (
      <div className={`inline-flex items-center gap-2.5 ${className}`}>
        <MeetyMarkSvg className="h-9 w-9 shrink-0" />
        <span className="text-[22px] font-bold tracking-tight text-[var(--color-text)]">
          {APP_NAME}
        </span>
      </div>
    );
  }

  return <MeetyMarkSvg className={`h-10 w-10 shrink-0 ${className}`} />;
}
