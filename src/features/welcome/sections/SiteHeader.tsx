import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Languages, Menu, Monitor, Moon, Sun, X } from 'lucide-react';
import {
  type LanguagePreference,
  resolveLanguage,
  useLanguageStore,
} from '../../../core/i18n/langStore';
import { strings } from '../../../strings/en';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';
import { BrandLogo } from '../../../ui/BrandLogo';
import {
  type ThemePreference,
  useThemeStore,
} from '../../settings/themeStore';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { ThemeSwitch } from '../components/ThemeSwitch';
import { WelcomeButton } from '../components/WelcomeButton';

interface SiteHeaderProps {
  scrolled: boolean;
  signingIn: boolean;
  configMissing: boolean;
  onSignIn: () => void;
  onStartMeeting: () => void;
  onNavigateSection: (id: string) => void;
}

export function SiteHeader({
  scrolled,
  signingIn,
  configMissing,
  onSignIn,
  onStartMeeting,
  onNavigateSection,
}: SiteHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const t = useWelcomeStrings();
  const { theme, setTheme } = useThemeStore();
  const { language, setLanguage } = useLanguageStore();
  const activeLang = resolveLanguage(language);

  const nextThemeMap: Record<ThemePreference, ThemePreference> = {
    system: 'light',
    light: 'dark',
    dark: 'system',
  };
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;
  const themeText =
    theme === 'light'
      ? t.themeLight
      : theme === 'dark'
        ? t.themeDark
        : t.themeSystem;

  const navItems = [
    { id: 'features', label: t.navFeatures },
    { id: 'how-it-works', label: t.navHowItWorks },
    { id: 'questions', label: t.navQuestions },
  ] as const;

  const handleLinkClick = (id: string) => {
    setMenuOpen(false);
    onNavigateSection(id);
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-colors duration-200 ${
        scrolled
          ? 'border-b border-[var(--color-welcome-line)] bg-[var(--color-welcome-bg)]'
          : 'border-b border-transparent bg-transparent'
      }`}
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        boxShadow: scrolled ? 'var(--shadow-welcome-elevated)' : undefined,
      }}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[12px] focus:bg-[var(--color-cobalt)] focus:px-4 focus:py-2.5 focus:text-[15px] focus:font-medium focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-[var(--color-cobalt)]"
      >
        {t.skipToContent}
      </a>

      <div className="mx-auto flex h-[60px] w-full max-w-[1200px] items-center justify-between gap-4 px-[24px] sm:px-[40px] lg:h-[72px]">
        <BrandLogo variant="wordmark" />

        <nav
          aria-label="Primary"
          className="hidden items-center gap-6 lg:flex"
        >
          {navItems.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.id);
              }}
              className="inline-flex min-h-[44px] items-center rounded-[12px] px-2 text-[15px] font-medium text-[var(--color-welcome-text-secondary)] transition-colors hover:text-[var(--color-welcome-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setTheme(nextThemeMap[theme])}
            aria-label={`${t.themeLabel}: ${themeText}`}
            title={`${t.themeLabel}: ${themeText}`}
            className="inline-flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[12px] text-[var(--color-welcome-text-secondary)] hover:bg-[var(--color-welcome-bg-soft)] hover:text-[var(--color-welcome-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
          >
            <ThemeIcon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <label className="hidden min-h-[44px] items-center gap-1.5 rounded-[12px] px-2.5 text-[14px] font-medium text-[var(--color-welcome-text-secondary)] hover:bg-[var(--color-welcome-bg-soft)] hover:text-[var(--color-welcome-text)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--color-cobalt)] sm:inline-flex">
            <Languages className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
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

          <WelcomeButton
            type="button"
            variant="quiet"
            size="medium"
            disabled={configMissing || signingIn}
            onClick={onSignIn}
          >
            {t.signIn}
          </WelcomeButton>

          <div className="hidden lg:block">
            <WelcomeButton
              type="button"
              variant="primary"
              size="medium"
              loading={signingIn}
              disabled={configMissing}
              onClick={onStartMeeting}
            >
              {t.startMeeting}
            </WelcomeButton>
          </div>

          <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                aria-label="Open menu"
                className="inline-flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[12px] text-[var(--color-welcome-text)] hover:bg-[var(--color-welcome-bg-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)] lg:hidden"
              >
                <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </Dialog.Trigger>

            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-[#131A33]/50" />
              <Dialog.Content
                className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[340px] flex-col justify-between bg-[var(--color-welcome-bg)] p-6 text-[var(--color-welcome-text)] focus:outline-none"
                style={{
                  paddingTop: 'calc(20px + env(safe-area-inset-top))',
                  paddingBottom: 'calc(24px + env(safe-area-inset-bottom))',
                  boxShadow: 'var(--shadow-welcome-elevated)',
                }}
              >
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <Dialog.Title className="text-[18px] font-semibold">
                      {strings.appName}
                    </Dialog.Title>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        aria-label="Close menu"
                        className="inline-flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[12px] text-[var(--color-welcome-text)] hover:bg-[var(--color-welcome-bg-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
                      >
                        <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </Dialog.Close>
                  </div>

                  <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
                    {navItems.map((item) => (
                      <a
                        key={item.id}
                        href={`#${item.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          handleLinkClick(item.id);
                        }}
                        className="inline-flex min-h-[44px] items-center rounded-[12px] px-3 text-[16px] font-medium text-[var(--color-welcome-text)] hover:bg-[var(--color-welcome-bg-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
                      >
                        {item.label}
                      </a>
                    ))}
                  </nav>
                </div>

                <div className="space-y-3 border-t border-[var(--color-welcome-line)] pt-5">
                  <div className="flex flex-wrap items-center gap-2 pb-1">
                    <ThemeSwitch />
                    <LanguageSwitch />
                  </div>
                  <WelcomeButton
                    type="button"
                    variant="secondary"
                    size="medium"
                    disabled={configMissing || signingIn}
                    onClick={() => {
                      setMenuOpen(false);
                      onSignIn();
                    }}
                    className="w-full"
                  >
                    {t.signIn}
                  </WelcomeButton>
                  <WelcomeButton
                    type="button"
                    variant="primary"
                    size="large"
                    loading={signingIn}
                    disabled={configMissing}
                    onClick={() => {
                      setMenuOpen(false);
                      onStartMeeting();
                    }}
                    className="w-full"
                  >
                    {t.startMeeting}
                  </WelcomeButton>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </header>
  );
}
