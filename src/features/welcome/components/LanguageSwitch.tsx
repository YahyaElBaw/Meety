import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown, Languages } from 'lucide-react';
import {
  type LanguagePreference,
  resolveLanguage,
  useLanguageStore,
} from '../../../core/i18n/langStore';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';

const LANG_OPTIONS: { value: LanguagePreference; code: string; name: string }[] = [
  { value: 'en', code: 'EN', name: 'English' },
  { value: 'fr', code: 'FR', name: 'Français' },
  { value: 'ar', code: 'AR', name: 'العربية' },
];

interface LanguageSwitchProps {
  variant?: 'header' | 'default';
}

export function LanguageSwitch({ variant = 'default' }: LanguageSwitchProps) {
  const { language, setLanguage } = useLanguageStore();
  const activeLang = resolveLanguage(language);
  const t = useWelcomeStrings();

  const triggerClass =
    variant === 'header'
      ? 'inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[12px] px-2.5 text-[14px] font-semibold text-[var(--color-welcome-text)] hover:bg-[var(--color-welcome-bg-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]'
      : 'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)] px-3 text-[14px] font-semibold text-[var(--color-welcome-text)] hover:bg-[var(--color-welcome-bg-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]';

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={t.langLabel}
          className={triggerClass}
        >
          <Languages
            className="h-4 w-4 shrink-0 text-[var(--color-welcome-text-secondary)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="uppercase">{activeLang}</span>
          <ChevronDown
            className="h-3.5 w-3.5 shrink-0 text-[var(--color-welcome-text-secondary)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[148px] rounded-[14px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)] p-1.5 text-[var(--color-welcome-text)]"
          style={{ boxShadow: 'var(--shadow-welcome-elevated)' }}
        >
          {LANG_OPTIONS.map((opt) => {
            const selected = activeLang === opt.value;
            return (
              <DropdownMenu.Item
                key={opt.value}
                onSelect={() => setLanguage(opt.value)}
                className={`flex min-h-[40px] cursor-pointer items-center justify-between gap-3 rounded-[10px] px-3 text-[14px] outline-none transition-colors focus:bg-[var(--color-welcome-bg-soft)] ${
                  selected
                    ? 'bg-[var(--color-welcome-bg-soft)] font-semibold'
                    : 'font-medium hover:bg-[var(--color-welcome-bg-soft)]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="w-6 text-[12px] font-semibold text-[var(--color-welcome-text-secondary)]">
                    {opt.code}
                  </span>
                  <span>{opt.name}</span>
                </span>
                {selected ? (
                  <Check
                    className="h-4 w-4 text-[var(--color-cobalt)]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                ) : null}
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
