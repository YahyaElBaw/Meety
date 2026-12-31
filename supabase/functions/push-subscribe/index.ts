import { z } from 'npm:zod@3';
import { AuthError, requireUser } from '../_shared/auth.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';
import { sendWebPushToUser, type PushSubscriptionDoc } from '../_shared/push.ts';

const Schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('subscribe'),
    endpoint: z.string().url().max(2000),
    p256dh: z.string().min(1).max(500),
    auth: z.string().min(1).max(500),
    deviceLabel: z.string().max(120).optional(),
  }),
  z.object({
    action: z.literal('unsubscribe'),
    endpoint: z.string().url().max(2000),
  }),
  z.object({ action: z.literal('test') }),
]);

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, origin);
  }

  try {
    const user = await requireUser(req);
    const body = await req.json();
    const parsed = Schema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: 'Invalid subscription payload' }, 400, origin);
    }

    const db = await getMongoDb();
    const col = db.collection<PushSubscriptionDoc>('push_subscriptions');

    if (parsed.data.action === 'test') {
      const result = await sendWebPushToUser(db, user.userId, {
        title: 'Meety',
        body: 'Notifications are working on this device.',
        url: '/',
        tag: 'meety-test',
      });
      if (result.sent === 0) {
        return jsonResponse(
          { error: result.reason || 'Push delivery failed.' },
          400,
          origin,
        );
      }
      return jsonResponse({ ok: true, sent: result.sent }, 200, origin);
    }

    if (parsed.data.action === 'unsubscribe') {
      await col.deleteOne({
        userId: user.userId,
        endpoint: parsed.data.endpoint,
      });
      return jsonResponse({ ok: true }, 200, origin);
    }

    const now = new Date().toISOString();
    await col.updateOne(
      { endpoint: parsed.data.endpoint },
      {
        $set: {
          userId: user.userId,
          p256dh: parsed.data.p256dh,
          auth: parsed.data.auth,
          deviceLabel: parsed.data.deviceLabel ?? null,
        },
        $setOnInsert: {
          _id: crypto.randomUUID(),
          createdAt: now,
        },
      },
      { upsert: true },
    );

    return jsonResponse({ ok: true }, 200, origin);
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, err.status, origin);
    }
    return jsonResponse({ error: 'Internal server error' }, 500, origin);
  }
});
