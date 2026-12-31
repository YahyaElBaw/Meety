/// <reference lib="webworker" />
import { precacheAndRoute } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);

interface PushPayload {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
  callId?: string;
}

self.addEventListener('message', (event) => {
  if (event.data && (event.data as { type?: string }).type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});

self.addEventListener('push', (event) => {
  let payload: PushPayload = {};
  if (event.data) {
    try {
      payload = event.data.json() as PushPayload;
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = payload.title || 'Meety';
  const options = {
    body: payload.body || 'New activity',
    icon: '/app-icon.jpeg',
    badge: '/app-icon.jpeg',
    tag: payload.tag || 'meety-notification',
    renotify: true,
    silent: false,
    requireInteraction: Boolean(payload.callId),
    vibrate: payload.callId ? [300, 150, 300, 150, 300] : [180, 80, 180],
    data: {
      url: payload.url || '/',
      callId: payload.callId ?? null,
    },
  } as NotificationOptions;

  // Every push must show a visible notification (required on iOS 16.4+)
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data as { url?: string } | undefined)?.url || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            void client.focus();
            if ('navigate' in client) {
              return (client as WindowClient).navigate(targetUrl);
            }
            return client;
          }
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});
