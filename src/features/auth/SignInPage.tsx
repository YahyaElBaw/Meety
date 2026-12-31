import { useRef, useState } from 'react';
import {
  CalendarCheck2,
  MessageCircle,
  Mic,
  MonitorUp,
  PhoneOff,
  Smartphone,
  Video,
} from 'lucide-react';
import { getMissingConfigKeys } from '../../core/config';
import { strings } from '../../strings/en';
import { BrandLogo } from '../../ui/BrandLogo';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { getPublicConfig, getSupabaseClient } from './supabase';

type AuthMode = 'login' | 'signup';

function GoogleMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-5 w-5 shrink-0"
    >
      <path
        fill="#FFFFFF"
        d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.48-1.69 4.34-5.27 4.34-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.8 4.19 14.7 3.25 12.18 3.25 7.21 3.25 3.18 7.28 3.18 12.25s4.03 9 9 9c5.19 0 8.63-3.65 8.63-8.79 0-.59-.06-1.04-.14-1.36Z"
      />
    </svg>
  );
}

function MeetingStagePreview() {
  return (
    <div
      aria-hidden="true"
      className="relative overflow-hidden rounded-[18px] bg-[var(--color-stage)] p-3.5 text-[var(--color-stage-text)] shadow-inner"
    >
      <div className="mb-3 flex items-center justify-between text-[12px] text-[var(--color-stage-muted)]">
        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-stage-text)]">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--color-green)]" />
          m/sun-room-now
        </span>
        <span className="rounded-full bg-[var(--color-stage-surface)] px-2.5 py-0.5 text-[11px]">
          720p · HD
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="relative flex aspect-[4/3] flex-col items-center justify-center rounded-[14px] bg-[var(--color-stage-surface)] ring-2 ring-[var(--color-mango)]">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-cobalt)] text-[15px] font-semibold text-white">
            AL
          </div>
          <span className="mt-2 text-[12px] font-medium text-[var(--color-stage-text)]">
            Alex
          </span>
          <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-mango)] text-[var(--color-ink)]">
            <Mic className="h-3 w-3" />
          </span>
        </div>

        <div className="relative flex aspect-[4/3] flex-col items-center justify-center rounded-[14px] bg-[var(--color-stage-surface)]/80">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2b3764] text-[15px] font-semibold text-[var(--color-stage-text)]">
            SM
          </div>
          <span className="mt-2 text-[12px] font-medium text-[var(--color-stage-muted)]">
            Sam
          </span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-stage-surface)] text-[var(--color-stage-text)]">
          <Mic className="h-3.5 w-3.5" />
        </span>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-stage-surface)] text-[var(--color-stage-text)]">
          <Video className="h-3.5 w-3.5" />
        </span>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-stage-surface)] text-[var(--color-stage-text)]">
          <MonitorUp className="h-3.5 w-3.5" />
        </span>
        <span className="flex h-8 w-9 items-center justify-center rounded-full bg-[var(--color-red)] text-white">
          <PhoneOff className="h-3.5 w-3.5" />
        </span>
      </div>
    </div>
  );
}

const FEATURES = [
  {
    icon: Video,
    title: strings.auth.featureVideoTitle,
    body: strings.auth.featureVideoBody,
  },
  {
    icon: CalendarCheck2,
    title: strings.auth.featureLinksTitle,
    body: strings.auth.featureLinksBody,
  },
  {
    icon: MessageCircle,
    title: strings.auth.featureChatTitle,
    body: strings.auth.featureChatBody,
  },
] as const;

export function SignInPage() {
  const client = getSupabaseClient();
  const missingKeys = getMissingConfigKeys(getPublicConfig());
  const [mode, setMode] = useState<AuthMode>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const authCardRef = useRef<HTMLElement | null>(null);

  const selectModeAndFocus = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    authCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleGoogleAuth = async () => {
    if (!client) return;
    setError(null);
    setLoading(true);
    const { error: authError } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (authError) {
      setError(strings.auth.signInError);
      setLoading(false);
    }
  };

  const isLogin = mode === 'login';

  return (
    <div
      className="relative h-[100dvh] overflow-y-auto overflow-x-hidden bg-[var(--color-bg)]"
      style={{
        paddingTop: 'calc(16px + env(safe-area-inset-top))',
        paddingBottom: 'calc(24px + env(safe-area-inset-bottom))',
      }}
    >
      {/* Subtle ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] opacity-65"
        style={{
          background:
            'radial-gradient(60% 80% at 15% 10%, rgba(43, 75, 242, 0.14), transparent 70%), radial-gradient(50% 70% at 85% 20%, rgba(255, 180, 46, 0.10), transparent 70%)',
        }}
      />

      {/* Top navigation bar */}
      <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 pb-6 sm:px-6 lg:px-8">
        <BrandLogo variant="wordmark" />
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => selectModeAndFocus('login')}
            className="min-h-[44px] px-4 text-[14px]"
          >
            {strings.auth.loginTab}
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => selectModeAndFocus('signup')}
            className="min-h-[44px] px-4 text-[14px]"
          >
            {strings.auth.signupTab}
          </Button>
        </div>
      </header>

      <main className="relative mx-auto flex w-full max-w-5xl flex-col justify-center px-4 pb-6 sm:px-6 lg:min-h-[calc(100dvh-110px)] lg:px-8">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Brand & product value */}
          <section className="animate-meety-fade-up flex flex-col items-start lg:col-span-7">
            <span className="inline-flex items-center rounded-full bg-[var(--color-surface)] px-3.5 py-1 text-[12px] font-medium text-[var(--color-cobalt)] shadow-xs ring-1 ring-black/5 dark:ring-white/10">
              {strings.auth.badge}
            </span>

            <h1 className="mt-4 text-[32px] font-bold leading-[1.12] tracking-tight text-[var(--color-text)] sm:text-[44px]">
              {strings.auth.heroTitle}
            </h1>
            <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-[var(--color-text-muted)] sm:text-[18px]">
              {strings.auth.subheadline}
            </p>

            {/* Primary Hero CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="primary"
                onClick={() => selectModeAndFocus('signup')}
                className="min-h-[46px] px-5 text-[15px]"
              >
                {strings.auth.signupTab}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => selectModeAndFocus('login')}
                className="min-h-[46px] px-5 text-[15px]"
              >
                {strings.auth.loginTab}
              </Button>
            </div>

            <div className="mt-7 hidden w-full gap-3.5 sm:grid sm:grid-cols-3 lg:grid-cols-1">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="flex items-start gap-3.5 rounded-[16px] bg-[var(--color-surface)]/80 p-3.5 ring-1 ring-black/5 backdrop-blur-xs dark:ring-white/10"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--color-cobalt)]/10 text-[var(--color-cobalt)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold text-[var(--color-text)]">
                      {title}
                    </h2>
                    <p className="mt-0.5 text-[13px] leading-snug text-[var(--color-text-muted)]">
                      {body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Auth card */}
          <section
            ref={authCardRef}
            className="animate-meety-fade-up lg:col-span-5"
            style={{ animationDelay: '70ms' }}
          >
            <Card className="overflow-hidden rounded-[22px] p-5 shadow-lg shadow-black/[0.04] ring-1 ring-black/5 sm:p-6 dark:ring-white/10">
              <MeetingStagePreview />

              {/* Log in / Sign up segmented toggle */}
              <div
                role="tablist"
                aria-label="Account mode"
                className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-[var(--color-surface-subtle)] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isLogin}
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`min-h-[40px] cursor-pointer rounded-full text-[14px] font-semibold transition-all duration-200 ${
                    isLogin
                      ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-xs'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {strings.auth.loginTab}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isLogin}
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className={`min-h-[40px] cursor-pointer rounded-full text-[14px] font-semibold transition-all duration-200 ${
                    !isLogin
                      ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-xs'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {strings.auth.signupTab}
                </button>
              </div>

              <div className="mt-4">
                <h2 className="text-[20px] font-semibold tracking-tight text-[var(--color-text)]">
                  {isLogin ? strings.auth.loginTitle : strings.auth.signupTitle}
                </h2>
                <p className="mt-1 text-[14px] leading-relaxed text-[var(--color-text-muted)]">
                  {isLogin
                    ? strings.auth.loginSubtitle
                    : strings.auth.signupSubtitle}
                </p>
              </div>

              {!client || missingKeys.length > 0 ? (
                <div className="mt-4 w-full rounded-[14px] bg-[var(--color-surface-subtle)] p-4 text-[15px]">
                  <p className="font-medium">{strings.common.missingConfigTitle}</p>
                  <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">
                    {strings.common.missingConfigBody}
                  </p>
                  <ul className="mt-2 list-disc ps-5 text-[13px]">
                    {missingKeys.map((key) => (
                      <li key={key}>
                        <code>{key}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="mt-5 flex w-full flex-col gap-3">
                  {error ? (
                    <div
                      role="alert"
                      className="rounded-[14px] bg-[var(--color-red)] px-3.5 py-2.5 text-[14px] text-white"
                    >
                      {error}
                    </div>
                  ) : null}

                  <Button
                    type="button"
                    onClick={handleGoogleAuth}
                    disabled={loading}
                    className="min-h-[48px] w-full gap-2.5 text-[15px] shadow-sm transition-transform duration-200 active:scale-[0.99]"
                  >
                    <GoogleMark />
                    <span>
                      {loading
                        ? strings.auth.signingIn
                        : isLogin
                          ? strings.auth.continueWithGoogleLogin
                          : strings.auth.continueWithGoogleSignup}
                    </span>
                  </Button>
                </div>
              )}

              <div className="mt-4 flex items-center justify-center gap-2 border-t border-black/5 pt-3.5 text-[12px] text-[var(--color-text-muted)] dark:border-white/10">
                <Smartphone className="h-3.5 w-3.5 shrink-0" />
                <span>{strings.auth.worksOnNote}</span>
              </div>
            </Card>

            {/* Compact feature strip for small mobile screens */}
            <div className="mt-4 grid gap-2.5 sm:hidden">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="flex items-start gap-3 rounded-[14px] bg-[var(--color-surface)]/80 p-3 ring-1 ring-black/5 dark:ring-white/10"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-cobalt)]/10 text-[var(--color-cobalt)]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[14px] font-semibold text-[var(--color-text)]">
                      {title}
                    </h2>
                    <p className="mt-0.5 text-[12px] leading-snug text-[var(--color-text-muted)]">
                      {body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
