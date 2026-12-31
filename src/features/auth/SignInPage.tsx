import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMissingConfigKeys } from '../../core/config';
import { normalizeMeetingCodeInput } from '../../core/meetings/meetingCode';
import { strings } from '../../strings/en';
import { BrandLogo } from '../../ui/BrandLogo';
import { Button } from '../../ui/Button';
import { getPublicConfig, getSupabaseClient } from './supabase';
import {
  DevicesSnippet,
  HeroMeetingVisual,
  LobbyInviteSnippet,
  ScreenShareSnippet,
} from './WelcomeVisuals';

export const POST_SIGNIN_INTENT_KEY = 'meety_post_signin_intent';

export function SignInPage() {
  const client = getSupabaseClient();
  const navigate = useNavigate();
  const missingKeys = getMissingConfigKeys(getPublicConfig());

  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  const startGoogleSignIn = async (intent?: 'start-meeting') => {
    if (!client) return;
    setAuthError(null);
    setSigningIn(true);
    try {
      if (intent) {
        window.sessionStorage.setItem(POST_SIGNIN_INTENT_KEY, intent);
      } else {
        window.sessionStorage.removeItem(POST_SIGNIN_INTENT_KEY);
      }
    } catch {
      // Ignore storage errors
    }

    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) {
      setAuthError(strings.auth.signInError);
      setSigningIn(false);
    }
  };

  const handleJoinSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const normalized = normalizeMeetingCodeInput(codeInput);
    if (!normalized) {
      setCodeError(strings.auth.invalidCode);
      return;
    }
    setCodeError(null);
    navigate(`/m/${normalized}`);
  };

  const configMissing = !client || missingKeys.length > 0;

  return (
    <div
      id="top"
      className="h-[100dvh] overflow-y-auto overflow-x-hidden bg-[var(--color-bg)] text-[var(--color-text)]"
      style={{
        paddingTop: 'calc(16px + env(safe-area-inset-top))',
        paddingBottom: 'calc(24px + env(safe-area-inset-bottom))',
      }}
    >
      {/* Header: Meety logo on the left, "Sign in" on the right. Nothing else. */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-2 sm:px-6 lg:px-8">
        <BrandLogo variant="wordmark" />
        <Button
          type="button"
          variant="secondary"
          disabled={signingIn || configMissing}
          onClick={() => void startGoogleSignIn()}
          className="min-h-[44px] px-5 text-[15px]"
        >
          {signingIn ? strings.auth.signingIn : strings.auth.signInButton}
        </Button>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* First screen: Left-aligned text & controls on PC; title, button & code field above visual on iPhone */}
        <section className="grid items-center gap-8 pb-12 pt-6 sm:pt-10 lg:grid-cols-12 lg:gap-12 lg:py-16">
          <div className="text-left lg:col-span-5">
            <h1 className="text-[32px] font-bold leading-[1.12] tracking-tight text-[var(--color-text)] sm:text-[42px]">
              {strings.auth.heroTitle}
            </h1>
            <p className="mt-4 max-w-lg text-[16px] leading-relaxed text-[var(--color-text-muted)] sm:text-[18px]">
              {strings.auth.subheadline}
            </p>

            {configMissing ? (
              <div className="mt-6 rounded-[14px] bg-[var(--color-surface)] p-4 text-[15px]">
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
              <div className="mt-6 space-y-3">
                {authError ? (
                  <div
                    role="alert"
                    className="rounded-[14px] bg-[var(--color-red)] px-3.5 py-2.5 text-[14px] text-white"
                  >
                    {authError}
                  </div>
                ) : null}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                  <Button
                    type="button"
                    variant="primary"
                    disabled={signingIn}
                    onClick={() => void startGoogleSignIn('start-meeting')}
                    className="min-h-[46px] shrink-0 px-5 text-[15px]"
                  >
                    {signingIn
                      ? strings.auth.signingIn
                      : strings.auth.startMeeting}
                  </Button>

                  <form
                    onSubmit={handleJoinSubmit}
                    noValidate
                    className="flex min-w-0 flex-1 items-stretch gap-2"
                  >
                    <input
                      type="text"
                      value={codeInput}
                      onChange={(e) => {
                        setCodeInput(e.target.value);
                        if (codeError) setCodeError(null);
                      }}
                      placeholder={strings.auth.codePlaceholder}
                      aria-label={strings.auth.codePlaceholder}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="min-h-[46px] min-w-0 flex-1 rounded-[14px] border border-black/15 bg-[var(--color-surface)] px-3.5 text-[16px] text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)] dark:border-white/15"
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      className="min-h-[46px] shrink-0 px-4 text-[15px]"
                    >
                      {strings.auth.joinButton}
                    </Button>
                  </form>
                </div>

                {codeError ? (
                  <p
                    role="alert"
                    className="text-[14px] font-medium text-[var(--color-red)]"
                  >
                    {codeError}
                  </p>
                ) : null}
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <HeroMeetingVisual />
          </div>
        </section>

        {/* Three short parts, each with a real piece of the interface */}
        <section
          aria-label="How Meety works"
          className="space-y-10 border-t border-black/10 py-12 dark:border-white/10"
        >
          <div className="grid items-center gap-6 md:grid-cols-12 md:gap-10">
            <div className="text-left md:col-span-5">
              <h2 className="text-[22px] font-semibold tracking-tight text-[var(--color-text)]">
                {strings.auth.shareTitle}
              </h2>
              <p className="mt-2 text-[16px] leading-relaxed text-[var(--color-text-muted)]">
                {strings.auth.shareBody}
              </p>
            </div>
            <div className="md:col-span-7">
              <ScreenShareSnippet />
            </div>
          </div>

          <div className="grid items-center gap-6 md:grid-cols-12 md:gap-10">
            <div className="text-left md:col-span-5">
              <h2 className="text-[22px] font-semibold tracking-tight text-[var(--color-text)]">
                {strings.auth.inviteTitle}
              </h2>
              <p className="mt-2 text-[16px] leading-relaxed text-[var(--color-text-muted)]">
                {strings.auth.inviteBody}
              </p>
            </div>
            <div className="md:col-span-7">
              <LobbyInviteSnippet />
            </div>
          </div>

          <div className="grid items-center gap-6 md:grid-cols-12 md:gap-10">
            <div className="text-left md:col-span-5">
              <h2 className="text-[22px] font-semibold tracking-tight text-[var(--color-text)]">
                {strings.auth.devicesTitle}
              </h2>
              <p className="mt-2 text-[16px] leading-relaxed text-[var(--color-text-muted)]">
                {strings.auth.devicesBody}
              </p>
            </div>
            <div className="md:col-span-7">
              <DevicesSnippet />
            </div>
          </div>
        </section>

        {/* Final line */}
        <section className="flex flex-col items-start justify-between gap-4 border-t border-black/10 py-12 sm:flex-row sm:items-center dark:border-white/10">
          <h2 className="text-[24px] font-semibold tracking-tight text-[var(--color-text)]">
            {strings.auth.finalCtaTitle}
          </h2>
          {!configMissing ? (
            <Button
              type="button"
              variant="primary"
              disabled={signingIn}
              onClick={() => void startGoogleSignIn('start-meeting')}
              className="min-h-[46px] px-6 text-[15px]"
            >
              {signingIn ? strings.auth.signingIn : strings.auth.startMeeting}
            </Button>
          ) : null}
        </section>
      </main>

      {/* Footer: only links to pages/anchors that exist */}
      <footer className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 border-t border-black/10 px-4 py-6 text-[14px] text-[var(--color-text-muted)] sm:px-6 lg:px-8 dark:border-white/10">
        <span>{strings.appName}</span>
        <div className="flex items-center gap-4">
          <a
            href="#top"
            className="inline-flex min-h-[44px] items-center rounded-[10px] px-2 hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
          >
            Top
          </a>
          {!configMissing ? (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void startGoogleSignIn()}
              className="inline-flex min-h-[44px] cursor-pointer items-center rounded-[10px] px-2 font-medium text-[var(--color-text)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
            >
              {strings.auth.signInButton}
            </button>
          ) : null}
        </div>
      </footer>
    </div>
  );
}
