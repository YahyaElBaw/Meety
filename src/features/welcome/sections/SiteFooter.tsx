import { strings } from '../../../strings/en';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';
import { BrandLogo } from '../../../ui/BrandLogo';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { ThemeSwitch } from '../components/ThemeSwitch';

interface SiteFooterProps {
  onNavigateSection: (id: string) => void;
  onSignIn: () => void;
  configMissing: boolean;
}

export function SiteFooter({
  onNavigateSection,
  onSignIn,
  configMissing,
}: SiteFooterProps) {
  const t = useWelcomeStrings();
  const year = new Date().getFullYear();

  const links = [
    { id: 'features', label: t.navFeatures },
    { id: 'how-it-works', label: t.navHowItWorks },
    { id: 'questions', label: t.navQuestions },
  ];

  return (
    <footer className="border-t border-[var(--color-welcome-line)] bg-[var(--color-welcome-bg)] py-12">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-[24px] sm:px-[40px]">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <BrandLogo variant="wordmark" />
            <p className="mt-2 text-[14px] leading-[20px] text-[var(--color-welcome-text-secondary)]">
              {t.footerTagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ThemeSwitch />
            <LanguageSwitch />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 border-t border-[var(--color-welcome-line)] pt-6 text-[14px] text-[var(--color-welcome-text-secondary)] sm:flex-row sm:items-center">
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
            {links.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSection(link.id);
                }}
                className="inline-flex min-h-[44px] items-center rounded-[10px] px-1 hover:text-[var(--color-welcome-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
              >
                {link.label}
              </a>
            ))}
            {!configMissing ? (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-[10px] px-1 hover:text-[var(--color-welcome-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
              >
                {t.signIn}
              </button>
            ) : null}
          </nav>

          <p>
            © {year} {strings.appName}
          </p>
        </div>
      </div>
    </footer>
  );
}
