import { type FormEvent, useId, useState } from 'react';
import { Keyboard } from 'lucide-react';
import { normalizeMeetingCodeInput } from '../../../core/meetings/meetingCode';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';
import { WelcomeButton } from './WelcomeButton';

interface JoinFieldProps {
  onJoin: (normalizedCode: string) => void;
  className?: string;
}

export function JoinField({ onJoin, className = '' }: JoinFieldProps) {
  const t = useWelcomeStrings();
  const inputId = useId();
  const errorId = useId();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const hasText = value.trim().length > 0;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const normalized = normalizeMeetingCodeInput(value);
    if (!normalized) {
      setError(t.joinError);
      return;
    }
    setError(null);
    onJoin(normalized);
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={`w-full ${className}`}
    >
      <label htmlFor={inputId} className="sr-only">
        {t.joinLabel}
      </label>

      <div className="flex h-[52px] w-full items-center gap-2 rounded-[12px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)] pl-3.5 pr-1 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--color-cobalt)]">
        <Keyboard
          className="h-5 w-5 shrink-0 text-[var(--color-welcome-text-secondary)]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          placeholder={t.joinPlaceholder}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-[16px] text-[var(--color-welcome-text)] placeholder:text-[var(--color-welcome-text-secondary)] focus:outline-none"
        />
        <WelcomeButton
          type="submit"
          size="medium"
          variant={hasText ? 'primary' : 'quiet'}
          className="shrink-0"
        >
          {t.joinButton}
        </WelcomeButton>
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="mt-2 text-[14px] leading-[20px] text-[var(--color-red)]"
        >
          {error}
        </p>
      ) : null}
    </form>
  );
}
