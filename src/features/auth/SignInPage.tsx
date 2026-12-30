import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getMissingConfigKeys } from '../../core/config';
import { strings } from '../../strings/en';
import { BrandLogo } from '../../ui/BrandLogo';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { getPublicConfig, getSupabaseClient } from './supabase';

export function SignInPage() {
  const client = getSupabaseClient();
  const missingKeys = getMissingConfigKeys(getPublicConfig());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    if (!client) return;
    setError(null);
    setLoading(true);
    const { error: authError } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (authError) {
      setError(strings.auth.signInError);
      setLoading(false);
    }
  };

  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center p-4"
      style={{
        paddingTop: 'calc(16px + env(safe-area-inset-top))',
        paddingBottom: 'calc(16px + env(safe-area-inset-bottom))',
      }}
    >
      <Card className="w-full max-w-md p-6">
        <div className="flex flex-col items-start gap-4">
          <BrandLogo variant="wordmark" />
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[var(--color-text)]">
              {strings.auth.headline}
            </h1>
            <p className="mt-1 text-[15px] text-[var(--color-text-muted)]">
              {strings.auth.subheadline}
            </p>
          </div>

          {!client || missingKeys.length > 0 ? (
            <div className="w-full rounded-[14px] bg-[var(--color-surface-subtle)] p-4 text-[15px]">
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
            <div className="flex w-full flex-col gap-3">
              {error ? (
                <div
                  role="alert"
                  className="rounded-[14px] bg-[var(--color-red)] px-3.5 py-2.5 text-[15px] text-white"
                >
                  {error}
                </div>
              ) : null}

              <Button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full"
              >
                {loading
                  ? strings.auth.signingIn
                  : strings.auth.continueWithGoogle}
              </Button>
            </div>
          )}

          <div className="w-full border-t border-[var(--color-surface-subtle)] pt-3">
            <Link
              to="/call-test"
              className="inline-flex min-h-[44px] items-center text-[13px] font-medium text-[var(--color-cobalt)] hover:underline"
            >
              {strings.auth.callTestLink}
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
