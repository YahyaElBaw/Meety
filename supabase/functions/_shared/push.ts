import webpush from 'npm:web-push@3';
import type { Db } from 'npm:mongodb@6';

export interface PushSubscriptionDoc {
  _id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceLabel?: string | null;
  createdAt: string;
}

export interface WebPushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
  callId?: string;
}

let vapidConfigured = false;

function ensureVapid(): boolean {
  if (vapidConfigured) return true;
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject =
    Deno.env.get('VAPID_SUBJECT') || 'mailto:support@meety.app';

  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export async function sendWebPushToUser(
  db: Db,
  userId: string,
  payload: WebPushPayload,
): Promise<{ sent: number; failed: number; reason?: string }> {
  if (!ensureVapid()) {
    return {
      sent: 0,
      failed: 0,
      reason: 'VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY is missing in Supabase secrets.',
    };
  }

  const subs = await db
    .collection<PushSubscriptionDoc>('push_subscriptions')
    .find({ userId })
    .toArray();

  if (subs.length === 0) {
    return {
      sent: 0,
      failed: 0,
      reason: 'No push subscription saved for this user.',
    };
  }

  let sent = 0;
  let failed = 0;
  let lastError: string | undefined;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload),
          {
            TTL: 900, // 15 minutes
            urgency: 'high',
          },
        );
        sent += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode = (err as { statusCode?: number })?.statusCode;
        const body = (err as { body?: string })?.body;
        lastError = `Push error ${statusCode ?? 'unknown'}${body ? `: ${String(body).slice(0, 120)}` : ''}`;
        if (statusCode === 404 || statusCode === 410) {
          await db
            .collection<PushSubscriptionDoc>('push_subscriptions')
            .deleteOne({ _id: sub._id });
        }
      }
    }),
  );

  return { sent, failed, reason: sent === 0 ? lastError : undefined };
}
