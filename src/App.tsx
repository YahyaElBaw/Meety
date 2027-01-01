import { Suspense, lazy, useEffect, useRef } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import { createAppQueryClient } from './core/queryPersistence';
import { ProfileSetupPage } from './features/auth/ProfileSetupPage';
import { invokeAuthedApi } from './features/auth/supabase';
import { useAuth } from './features/auth/useAuth';
import {
  POST_SIGNIN_INTENT_KEY,
  WelcomePage,
} from './features/welcome/WelcomePage';
import { AppShell } from './ui/AppShell';
import { Card } from './ui/Card';
import { Skeleton } from './ui/Skeleton';

const InviteAcceptPage = lazy(() =>
  import('./features/contacts/InviteAcceptPage').then((m) => ({
    default: m.InviteAcceptPage,
  })),
);
const PreJoinPage = lazy(() =>
  import('./features/meetings/PreJoinPage').then((m) => ({
    default: m.PreJoinPage,
  })),
);

const queryClient = createAppQueryClient();

function AuthenticatedApp({ children }: { children?: React.ReactNode }) {
  const navigate = useNavigate();
  const intentHandledRef = useRef(false);
  const {
    session,
    sessionReady,
    profile,
    profileLoading,
    profileError,
    refetchProfile,
  } = useAuth();

  useEffect(() => {
    if (children || !session || !profile?.username || intentHandledRef.current) {
      return;
    }
    let intent: string | null = null;
    try {
      intent = window.sessionStorage.getItem(POST_SIGNIN_INTENT_KEY);
      if (intent) {
        window.sessionStorage.removeItem(POST_SIGNIN_INTENT_KEY);
      }
    } catch {
      return;
    }
    if (intent !== 'start-meeting') return;

    intentHandledRef.current = true;
    void invokeAuthedApi<{ meeting: { code?: string; slug: string } }>(
      'meetings-api',
      {
        action: 'create',
        title: 'Instant meeting',
        lobbyEnabled: true,
        instant: true,
      },
      session.access_token,
    )
      .then((res) => {
        const code = res.meeting.code ?? res.meeting.slug;
        if (code) {
          navigate(`/m/${code}`, { replace: true });
        }
      })
      .catch(() => {
        // Stay on Meet home if instant creation fails
      });
  }, [children, navigate, profile?.username, session]);

  if (!profile && (!sessionReady || (session && profileLoading))) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-4">
        <Card className="w-full max-w-md space-y-3 p-6">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-11 w-full" />
        </Card>
      </div>
    );
  }

  if (!session && !profile) {
    return <WelcomePage />;
  }

  if (session && !profile && profileError) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-4">
        <Card className="w-full max-w-md space-y-3 p-6">
          <h1 className="text-[19px] font-semibold">
            Could not load your profile
          </h1>
          <p className="text-[14px] text-[var(--color-text-muted)]">
            {profileError instanceof Error
              ? profileError.message
              : 'Please check your connection and try again.'}
          </p>
          <button
            type="button"
            onClick={() => void refetchProfile()}
            className="min-h-[44px] cursor-pointer rounded-[12px] bg-[var(--color-cobalt)] px-4 text-[15px] font-medium text-white"
          >
            Retry
          </button>
        </Card>
      </div>
    );
  }

  if (!profile || !profile.username) {
    return (
      <ProfileSetupPage
        initialProfile={profile}
        onComplete={refetchProfile}
      />
    );
  }

  return children ? <>{children}</> : <AppShell profile={profile} />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense
          fallback={
            <div className="flex min-h-[100dvh] items-center justify-center p-4">
              <Card className="w-full max-w-md space-y-3 p-6">
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-5 w-full" />
              </Card>
            </div>
          }
        >
          <Routes>
            <Route path="/m/:code" element={<PreJoinPage />} />
            <Route path="/meet/:slug" element={<PreJoinPage />} />
            <Route
              path="/invite/:code"
              element={
                <AuthenticatedApp>
                  <InviteAcceptPage />
                </AuthenticatedApp>
              }
            />
            <Route path="/" element={<AuthenticatedApp />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
