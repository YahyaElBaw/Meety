import { Languages } from 'lucide-react';
import {
  type LanguagePreference,
  resolveLanguage,
  useLanguageStore,
} from '../../../core/i18n/langStore';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';

export function LanguageSwitch() {
  const { language, setLanguage } = useLanguageStore();
  const activeLang = resolveLanguage(language);
  const t = useWelcomeStrings();

  return (
    <label className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)] px-3 text-[13px] font-medium text-[var(--color-welcome-text)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--color-cobalt)]">
      <Languages
        className="h-4 w-4 shrink-0 text-[var(--color-welcome-text-secondary)]"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span className="sr-only">{t.langLabel}</span>
      <select
        value={activeLang}
        onChange={(e) => setLanguage(e.target.value as LanguagePreference)}
        aria-label={t.langLabel}
        className="cursor-pointer bg-transparent text-[14px] font-semibold uppercase text-[var(--color-welcome-text)] focus:outline-none"
      >
        <option value="en">EN</option>
        <option value="fr">FR</option>
        <option value="ar">AR</option>
      </select>
    </label>
  );
}
