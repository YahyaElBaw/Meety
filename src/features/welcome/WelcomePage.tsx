import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMissingConfigKeys } from '../../core/config';
import { strings } from '../../strings/en';
import { getPublicConfig, getSupabaseClient } from '../auth/supabase';
import { Hero } from './sections/Hero';
import { SiteHeader } from './sections/SiteHeader';

const FeatureShowcase = lazy(() =>
  import('./sections/FeatureShowcase').then((m) => ({
    default: m.FeatureShowcase,
  })),
);
const HowItWorks = lazy(() =>
  import('./sections/HowItWorks').then((m) => ({
    default: m.HowItWorks,
  })),
);
const HostControl = lazy(() =>
  import('./sections/HostControl').then((m) => ({
    default: m.HostControl,
  })),
);
const Devices = lazy(() =>
  import('./sections/Devices').then((m) => ({
    default: m.Devices,
  })),
);
const Questions = lazy(() =>
  import('./sections/Questions').then((m) => ({
    default: m.Questions,
  })),
);
const FinalCall = lazy(() =>
  import('./sections/FinalCall').then((m) => ({
    default: m.FinalCall,
  })),
);
const SiteFooter = lazy(() =>
  import('./sections/SiteFooter').then((m) => ({
    default: m.SiteFooter,
  })),
);

export const POST_SIGNIN_INTENT_KEY = 'meety_post_signin_intent';

export function WelcomePage() {
  const client = getSupabaseClient();
  const navigate = useNavigate();
  const missingKeys = getMissingConfigKeys(getPublicConfig());
  const configMissing = !client || missingKeys.length > 0;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      setScrolled(el.scrollTop > 16);
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const startGoogleSignIn = useCallback(
    async (intent?: 'start-meeting') => {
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
    },
    [client],
  );

  const handleNavigateSection = useCallback((id: string) => {
    const container = scrollRef.current;
    const target = document.getElementById(id);
    if (!container || !target) return;
    const reduced =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const headerOffset = window.innerWidth >= 1024 ? 84 : 72;
    const top =
      target.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop -
      headerOffset;
    container.scrollTo({
      top: Math.max(0, top),
      behavior: reduced ? 'auto' : 'smooth',
    });
  }, []);

  return (
    <div
      ref={scrollRef}
      className="h-[100dvh] overflow-y-auto overflow-x-hidden bg-[var(--color-welcome-bg)] text-[var(--color-welcome-text)]"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <SiteHeader
        scrolled={scrolled}
        signingIn={signingIn}
        configMissing={configMissing}
        onSignIn={() => void startGoogleSignIn()}
        onStartMeeting={() => void startGoogleSignIn('start-meeting')}
        onNavigateSection={handleNavigateSection}
      />

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <Hero
          signingIn={signingIn}
          authError={authError}
          configMissing={configMissing}
          missingKeys={missingKeys}
          onStartMeeting={() => void startGoogleSignIn('start-meeting')}
          onJoinCode={(code) => navigate(`/m/${code}`)}
        />

        <Suspense fallback={null}>
          <FeatureShowcase />
          <HowItWorks />
          <HostControl />
          <Devices />
          <Questions />
          <FinalCall
            signingIn={signingIn}
            configMissing={configMissing}
            onStartMeeting={() => void startGoogleSignIn('start-meeting')}
            onJoinCode={(code) => navigate(`/m/${code}`)}
          />
        </Suspense>
      </main>

      <Suspense fallback={null}>
        <SiteFooter
          onNavigateSection={handleNavigateSection}
          onSignIn={() => void startGoogleSignIn()}
          configMissing={configMissing}
        />
      </Suspense>
    </div>
  );
}
