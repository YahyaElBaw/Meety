import { useEffect, useState } from 'react';
import { Bell, BellOff, Share } from 'lucide-react';
import { isAppleTouchDevice, urlBase64ToUint8Array } from '../../core/pushHelpers';
import { strings } from '../../strings/en';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { getPublicConfig, invokeAuthedApi } from '../auth/supabase';

export function NotificationsAndInstallCard() {
  const config = getPublicConfig();
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default',
  );
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isIos =
    typeof navigator !== 'undefined' &&
    isAppleTouchDevice(navigator.userAgent, navigator.maxTouchPoints ?? 0);

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);

  const pushSupported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;

  useEffect(() => {
    if (!pushSupported) return;
    void navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        setSubscribed(Boolean(sub));
      })
      .catch(() => {});
  }, [pushSupported]);

  const handleEnable = () => {
    if (!pushSupported) return;
    if (!config.vapidPublicKey) {
      setError(strings.settings.notificationsMissingVapid);
      return;
    }

    setError(null);
    setBusy(true);

    // Request permission synchronously from user tap (no preceding network await)
    void Notification.requestPermission()
      .then(async (result) => {
        setPermission(result);
        if (result !== 'granted') {
          setError(strings.settings.notificationsBlocked);
          return;
        }

        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            config.vapidPublicKey,
          ) as BufferSource,
        });

        const json = sub.toJSON();
        const p256dh = json.keys?.p256dh;
        const auth = json.keys?.auth;
        if (!json.endpoint || !p256dh || !auth) {
          throw new Error('Invalid push subscription');
        }

        await invokeAuthedApi('push-subscribe', {
          action: 'subscribe',
          endpoint: json.endpoint,
          p256dh,
          auth,
          deviceLabel: navigator.userAgent.slice(0, 80),
        });
        setSubscribed(true);
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : strings.settings.notificationsBlocked,
        );
      })
      .finally(() => {
        setBusy(false);
      });
  };

  const handleDisable = async () => {
    if (!pushSupported) return;
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await invokeAuthedApi('push-subscribe', {
          action: 'unsubscribe',
          endpoint: sub.endpoint,
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
    } finally {
      setBusy(false);
    }
  };

  if (isIos && !isStandalone) {
    return (
      <Card className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-[15px] font-semibold">
          <Share className="h-4 w-4 text-[var(--color-cobalt)]" />
          <span>{strings.settings.iphoneInstallTitle}</span>
        </div>
        <p className="text-[14px] text-[var(--color-text-muted)]">
          {strings.settings.iphoneInstallIntro}
        </p>
        <ol className="space-y-1 text-[14px]">
          <li>{strings.settings.iphoneStep1}</li>
          <li>{strings.settings.iphoneStep2}</li>
          <li>{strings.settings.iphoneStep3}</li>
        </ol>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-3">
      <span className="text-[13px] font-medium text-[var(--color-text-muted)]">
        {strings.settings.notificationsTitle}
      </span>

      {subscribed && permission === 'granted' ? (
        <>
          <p className="text-[14px] text-[var(--color-green)]">
            {strings.settings.notificationsEnabled}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setError(null);
                void invokeAuthedApi('push-subscribe', { action: 'test' }).catch(
                  (err) => {
                    setError(
                      err instanceof Error
                        ? err.message
                        : 'Test notification failed.',
                    );
                  },
                );
              }}
            >
              <span>Test notification</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={handleDisable}
            >
              <BellOff className="h-4 w-4" aria-hidden="true" />
              <span>{strings.settings.disableNotifications}</span>
            </Button>
          </div>
        </>
      ) : (
        <Button
          type="button"
          disabled={busy || !pushSupported}
          onClick={handleEnable}
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          <span>{strings.settings.enableNotifications}</span>
        </Button>
      )}

      {error ? (
        <p role="alert" className="text-[13px] text-[var(--color-red)]">
          {error}
        </p>
      ) : null}
    </Card>
  );
}
