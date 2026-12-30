import * as RadixAvatar from '@radix-ui/react-avatar';

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  online?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-9 w-9 text-[13px]',
  md: 'h-11 w-11 text-[15px]',
  lg: 'h-16 w-16 text-[22px]',
};

export function Avatar({ src, name, size = 'md', online }: AvatarProps) {
  const initial = (name.trim().slice(0, 1) || '?').toUpperCase();

  return (
    <div className="relative inline-flex shrink-0">
      <RadixAvatar.Root
        className={`inline-flex items-center justify-center overflow-hidden rounded-full bg-[var(--color-surface-subtle)] font-semibold text-[var(--color-text)] ${SIZE_CLASSES[size]}`}
      >
        {src ? (
          <RadixAvatar.Image
            src={src}
            alt={name}
            className="h-full w-full object-cover"
          />
        ) : null}
        <RadixAvatar.Fallback delayMs={100}>{initial}</RadixAvatar.Fallback>
      </RadixAvatar.Root>
      {online ? (
        <span
          aria-label="Online"
          className="absolute bottom-0 end-0 h-3 w-3 rounded-full border-2 border-[var(--color-surface)] bg-[var(--color-green)]"
        />
      ) : null}
    </div>
  );
}
