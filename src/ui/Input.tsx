import type { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | null;
  hint?: string;
}

export function Input({
  label,
  error,
  hint,
  className = '',
  id,
  ...props
}: InputProps) {
  const inputId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <label htmlFor={inputId} className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-[var(--color-text)]">
        {label}
      </span>
      <input
        id={inputId}
        className={`min-h-[44px] rounded-[14px] bg-[var(--color-surface-subtle)] px-3.5 py-2.5 text-[16px] text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)] ${className}`}
        {...props}
      />
      {error ? (
        <span role="alert" className="text-[13px] text-[var(--color-red)]">
          {error}
        </span>
      ) : hint ? (
        <span className="text-[13px] text-[var(--color-text-muted)]">
          {hint}
        </span>
      ) : null}
    </label>
  );
}
