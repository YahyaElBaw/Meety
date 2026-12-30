import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquare,
  Phone,
  Settings,
  Users,
  Video,
} from 'lucide-react';
import { strings } from '../strings/en';
import type { UserProfile } from '../features/auth/useAuth';
import { SettingsView } from '../features/settings/SettingsView';
import { Avatar } from './Avatar';
import { BrandLogo } from './BrandLogo';
import { Button } from './Button';
import { EmptyState } from './EmptyState';

type NavTab = 'chats' | 'calls' | 'people' | 'settings';

interface AppShellProps {
  profile: UserProfile;
}

export function AppShell({ profile }: AppShellProps) {
  const [activeTab, setActiveTab] = useState<NavTab>('chats');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof MessageSquare;
  }> = [
    { id: 'chats', label: strings.nav.chats, icon: MessageSquare },
    { id: 'calls', label: strings.nav.calls, icon: Phone },
    { id: 'people', label: strings.nav.people, icon: Users },
    { id: 'settings', label: strings.nav.settings, icon: Settings },
  ];

  const renderMainContent = () => {
    if (activeTab === 'settings') {
      return <SettingsView profile={profile} />;
    }
    if (activeTab === 'calls') {
      return (
        <EmptyState
          icon={<Video className="h-6 w-6" aria-hidden="true" />}
          title={strings.empty.callsTitle}
          description={strings.empty.callsBody}
          action={
            <Link to="/call-test">
              <Button type="button">{strings.empty.callsAction}</Button>
            </Link>
          }
        />
      );
    }
    if (activeTab === 'people') {
      return (
        <EmptyState
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
          title={strings.empty.peopleTitle}
          description={strings.empty.peopleBody}
        />
      );
    }
    return (
      <EmptyState
        icon={<MessageSquare className="h-6 w-6" aria-hidden="true" />}
        title={strings.empty.chatsTitle}
        description={strings.empty.chatsBody}
        action={
          <Button type="button" onClick={() => setActiveTab('people')}>
            {strings.empty.chatsAction}
          </Button>
        }
      />
    );
  };

  return (
    <div
      className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--color-bg)] text-[var(--color-text)]"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingInlineStart: 'env(safe-area-inset-left)',
        paddingInlineEnd: 'env(safe-area-inset-right)',
      }}
    >
      {!isOnline ? (
        <div
          role="status"
          className="bg-[var(--color-ink)] px-4 py-2 text-center text-[13px] text-white"
        >
          {strings.common.offlineBanner}
        </div>
      ) : null}

      {/* Desktop >= 1024px: 320px left column + center stage + optional details panel */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[320px_1fr_280px]">
        {/* Left sidebar (320px on PC, hidden on mobile except when browsing list) */}
        <aside className="hidden flex-col bg-[var(--color-surface)] p-4 lg:flex">
          <div className="flex items-center justify-between pb-4">
            <BrandLogo variant="wordmark" />
            <Avatar
              src={profile.avatar_url}
              name={profile.display_name || profile.username || '?'}
              size="sm"
              online
            />
          </div>

          <nav aria-label="Primary" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex min-h-[44px] items-center gap-3 rounded-[14px] px-3 py-2 text-[15px] font-medium transition-colors ${
                    active
                      ? 'bg-[var(--color-cobalt)] text-white'
                      : 'text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)]'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto pt-4">
            <Link
              to="/call-test"
              className="flex min-h-[44px] items-center gap-2 rounded-[14px] bg-[var(--color-surface-subtle)] px-3 py-2 text-[13px] font-medium text-[var(--color-text)] hover:opacity-90"
            >
              <Video className="h-4 w-4 text-[var(--color-cobalt)]" aria-hidden="true" />
              <span>{strings.auth.callTestLink}</span>
            </Link>
          </div>
        </aside>

        {/* Center main panel */}
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <header className="flex items-center justify-between bg-[var(--color-surface)] px-4 py-3 lg:hidden">
            <BrandLogo variant="wordmark" />
            <Avatar
              src={profile.avatar_url}
              name={profile.display_name || profile.username || '?'}
              size="sm"
              online
            />
          </header>

          <div className="flex min-h-0 flex-1 items-center justify-center">
            {renderMainContent()}
          </div>
        </main>

        {/* Optional right details panel on PC */}
        <aside className="hidden flex-col justify-center bg-[var(--color-surface)] p-5 lg:flex">
          <h2 className="text-[15px] font-semibold text-[var(--color-text)]">
            {strings.empty.detailsTitle}
          </h2>
          <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">
            {strings.empty.detailsBody}
          </p>
        </aside>
      </div>

      {/* Mobile bottom tabs (< 1024px) */}
      <nav
        aria-label="Bottom navigation"
        className="grid grid-cols-4 bg-[var(--color-surface)] px-2 pt-1 lg:hidden"
        style={{
          paddingBottom: 'max(8px, env(safe-area-inset-bottom))',
        }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[14px] py-1.5 text-[13px] font-medium ${
                active
                  ? 'text-[var(--color-cobalt)]'
                  : 'text-[var(--color-text-muted)]'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
