import { Monitor, Moon, Sun } from 'lucide-react';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';
import {
  type ThemePreference,
  useThemeStore,
} from '../../settings/themeStore';

export function ThemeSwitch() {
  const { theme, setTheme } = useThemeStore();
  const t = useWelcomeStrings();

  const options: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: 'system', label: t.themeSystem, icon: Monitor },
    { value: 'light', label: t.themeLight, icon: Sun },
    { value: 'dark', label: t.themeDark, icon: Moon },
  ];

  return (
    <div
      role="group"
      aria-label={t.themeLabel}
      className="inline-flex items-center rounded-[12px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)] p-1"
    >
      {options.map(({ value, label, icon: Icon }) => {
        const active = theme === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => setTheme(value)}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)] ${
              active
                ? 'bg-[var(--color-welcome-bg-soft)] text-[var(--color-welcome-text)]'
                : 'text-[var(--color-welcome-text-secondary)] hover:text-[var(--color-welcome-text)]'
            }`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
