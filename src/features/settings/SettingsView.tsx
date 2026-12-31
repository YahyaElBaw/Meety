import { useEffect, useState } from 'react';
import {
  getNotificationSoundPreference,
  playNotificationChime,
  setNotificationSoundPreference,
  type NotificationSoundPreset,
} from '../../core/notificationSound';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { getSupabaseClient } from '../auth/supabase';
import type { UserProfile } from '../auth/useAuth';
import { NotificationsAndInstallCard } from './NotificationsAndInstallCard';
import { useThemeStore, type ThemePreference } from './themeStore';

interface SettingsViewProps {
  profile: UserProfile;
}

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: 'system', label: strings.settings.themeSystem },
  { value: 'light', label: strings.settings.themeLight },
  { value: 'dark', label: strings.settings.themeDark },
];

const SOUND_OPTIONS: Array<{ value: NotificationSoundPreset; label: string }> = [
  { value: 'chime', label: 'Chime' },
  { value: 'bell', label: 'Bell' },
  { value: 'ping', label: 'Ping' },
  { value: 'silent', label: 'Silent' },
];

export function SettingsView({ profile }: SettingsViewProps) {
  const { theme, setTheme } = useThemeStore();
  const [notifSound, setNotifSound] = useState<NotificationSoundPreset>(() =>
    getNotificationSoundPreference(),
  );
  const [mediaPerm, setMediaPerm] = useState<'granted' | 'prompt' | 'denied'>(() => {
    try {
      return window.localStorage.getItem('meety-media-permission-granted') === '1'
        ? 'granted'
        : 'prompt';
    } catch {
      return 'prompt';
    }
  });
  const [mediaPermBusy, setMediaPermBusy] = useState(false);
  const [mediaPermError, setMediaPermError] = useState<string | null>(null);
  const client = getSupabaseClient();

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let active = true;
    void Promise.all([
      navigator.permissions.query({ name: 'microphone' as PermissionName }).catch(() => null),
      navigator.permissions.query({ name: 'camera' as PermissionName }).catch(() => null),
    ]).then(([mic, cam]) => {
      if (!active) return;
      if (mic?.state === 'denied' || cam?.state === 'denied') {
        setMediaPerm('denied');
      } else if (mic?.state === 'granted' && cam?.state === 'granted') {
        setMediaPerm('granted');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleAllowMediaOnce = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return;
    }
    setMediaPermError(null);
    setMediaPermBusy(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: true,
      });
      stream.getTracks().forEach((t) => t.stop());
      setMediaPerm('granted');
      try {
        window.localStorage.setItem('meety-media-permission-granted', '1');
      } catch {
        // Ignore storage errors
      }
    } catch {
      setMediaPerm('denied');
      setMediaPermError(
        'Permission was blocked. Allow Camera and Microphone in your browser site settings.',
      );
    } finally {
      setMediaPermBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!client) return;
    await client.auth.signOut();
  };

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 p-4">
      <h1 className="text-[22px] font-semibold tracking-tight">
        {strings.settings.title}
      </h1>

      <Card className="flex items-center gap-4">
        <Avatar
          src={profile.avatar_url}
          name={profile.display_name || profile.username || '?'}
          size="lg"
          online
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-semibold">
            {profile.display_name}
          </p>
          {profile.username ? (
            <p className="truncate text-[15px] text-[var(--color-text-muted)]">
              @{profile.username}
            </p>
          ) : null}
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <span className="text-[13px] font-medium text-[var(--color-text-muted)]">
          {strings.settings.themeLabel}
        </span>
        <div className="grid grid-cols-3 gap-2">
          {THEME_OPTIONS.map((option) => {
            const active = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setTheme(option.value)}
                aria-pressed={active}
                className={`min-h-[44px] rounded-[14px] px-3 py-2 text-[15px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--color-cobalt)] text-white'
                    : 'bg-[var(--color-surface-subtle)] text-[var(--color-text)]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </Card>

      <NotificationsAndInstallCard />

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[var(--color-text-muted)]">
            Camera &amp; microphone
          </span>
          <span
            className={`text-[12px] font-semibold ${
              mediaPerm === 'granted'
                ? 'text-[var(--color-green)]'
                : mediaPerm === 'denied'
                  ? 'text-[var(--color-red)]'
                  : 'text-[var(--color-text-muted)]'
            }`}
          >
            {mediaPerm === 'granted'
              ? 'Allowed'
              : mediaPerm === 'denied'
                ? 'Blocked'
                : 'Not set'}
          </span>
        </div>
        {mediaPermError ? (
          <p role="alert" className="text-[13px] text-[var(--color-red)]">
            {mediaPermError}
          </p>
        ) : null}
        <Button
          type="button"
          variant={mediaPerm === 'granted' ? 'secondary' : 'primary'}
          disabled={mediaPermBusy}
          onClick={() => void handleAllowMediaOnce()}
        >
          {mediaPermBusy
            ? 'Checking…'
            : mediaPerm === 'granted'
              ? 'Re-check camera & mic permission'
              : 'Allow camera & mic once'}
        </Button>
        <p className="text-[12px] text-[var(--color-text-muted)]">
          On iPhone, set Settings → Safari → Camera &amp; Microphone to Allow so it never asks again.
        </p>
      </Card>

      <Card className="flex flex-col gap-3">
        <span className="text-[13px] font-medium text-[var(--color-text-muted)]">
          Notification sound (when app is open)
        </span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SOUND_OPTIONS.map((option) => {
            const active = notifSound === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setNotifSound(option.value);
                  setNotificationSoundPreference(option.value);
                  playNotificationChime(option.value);
                }}
                aria-pressed={active}
                className={`min-h-[44px] cursor-pointer rounded-[14px] px-3 py-2 text-[14px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--color-cobalt)] text-white'
                    : 'bg-[var(--color-surface-subtle)] text-[var(--color-text)]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <p className="text-[12px] text-[var(--color-text-muted)]">
          Background push notifications when closed use your phone&apos;s system sound.
        </p>
      </Card>

      <Card className="flex flex-col gap-3">
        <span className="text-[13px] font-medium text-[var(--color-text-muted)]">
          {strings.settings.accountLabel}
        </span>
        <Button type="button" variant="danger" onClick={handleSignOut}>
          {strings.common.signOut}
        </Button>
      </Card>
    </div>
  );
}
