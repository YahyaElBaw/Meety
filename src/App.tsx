import { Suspense, lazy } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProfileSetupPage } from './features/auth/ProfileSetupPage';
import { SignInPage } from './features/auth/SignInPage';
import { useAuth } from './features/auth/useAuth';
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

const queryClient = new QueryClient();

function AuthenticatedApp({ children }: { children?: React.ReactNode }) {
  const {
    session,
    sessionReady,
    profile,
    profileLoading,
    refetchProfile,
  } = useAuth();

  if (!sessionReady || (session && profileLoading)) {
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

  if (!session) {
    return <SignInPage />;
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
