import { AccessToken } from 'npm:livekit-server-sdk@2';
import type { Db } from 'npm:mongodb@6';

export interface CallParticipantDoc {
  userId: string;
  status: 'invited' | 'joined' | 'declined' | 'missed' | 'left';
  joinedAt?: string | null;
  leftAt?: string | null;
}

export interface CallDoc {
  _id: string;
  conversationId: string;
  roomName: string;
  type: 'audio' | 'video';
  status: 'ringing' | 'active' | 'ended' | 'missed' | 'declined' | 'cancelled';
  startedBy: string;
  participants: CallParticipantDoc[];
  createdAt: string;
  answeredAt?: string | null;
  endedAt?: string | null;
  historyRecorded?: boolean;
}

export async function issueLivekitToken(
  roomName: string,
  identity: string,
  name: string,
): Promise<{ token: string; url: string | null }> {
  const apiKey = Deno.env.get('LIVEKIT_API_KEY');
  const apiSecret = Deno.env.get('LIVEKIT_API_SECRET');
  const livekitUrl = Deno.env.get('LIVEKIT_URL') ?? null;

  if (!apiKey || !apiSecret) {
    throw new Error('LIVEKIT_API_KEY or LIVEKIT_API_SECRET is not configured');
  }

  const at = new AccessToken(apiKey, apiSecret, {
    identity,
    name,
    ttl: '10m',
  });

  at.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  return { token: await at.toJwt(), url: livekitUrl };
}

export async function broadcastToTopic(
  topic: string,
  event: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return;

  await fetch(`${url.replace(/\/+$/, '')}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    },
    body: JSON.stringify({
      messages: [{ topic, event, payload }],
    }),
  }).catch(() => {});
}

export async function broadcastToUser(
  userId: string,
  event: string,
  payload: Record<string, unknown>,
): Promise<void> {
  return broadcastToTopic(`user:${userId}`, event, payload);
}

export function formatCallDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.max(0, Math.floor(seconds % 60));
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export async function recordCallHistoryMessage(
  db: Db,
  call: CallDoc,
): Promise<void> {
  const claimed = await db.collection<CallDoc>('calls').findOneAndUpdate(
    { _id: call._id, historyRecorded: { $ne: true } },
    { $set: { historyRecorded: true } },
  );
  if (!claimed) return;

  const now = call.endedAt ?? new Date().toISOString();
  const typeLabel = call.type === 'video' ? 'Video call' : 'Audio call';

  let body: string;
  if (call.status === 'missed') {
    body = `Missed ${call.type} call`;
  } else if (call.status === 'declined') {
    body = `${typeLabel} declined`;
  } else if (call.status === 'cancelled') {
    body = `${typeLabel} cancelled`;
  } else if (call.answeredAt) {
    const startMs = new Date(call.answeredAt).getTime();
    const endMs = new Date(now).getTime();
    const durSec = Math.max(1, Math.round((endMs - startMs) / 1000));
    body = `${typeLabel} · ${formatCallDuration(durSec)}`;
  } else {
    body = typeLabel;
  }

  const msgId = crypto.randomUUID();
  const clientId = `call-${call._id}`;

  await db.collection('messages').updateOne(
    {
      conversationId: call.conversationId,
      senderId: call.startedBy,
      clientId,
    },
    {
      $setOnInsert: {
        _id: msgId,
        conversationId: call.conversationId,
        senderId: call.startedBy,
        kind: 'call',
        body,
        clientId,
        attachment: null,
        createdAt: now,
      },
    },
    { upsert: true },
  );

  await db.collection('conversations').updateOne(
    { _id: call.conversationId },
    {
      $set: {
        lastMessageAt: now,
        lastMessagePreview: body,
      },
    },
  );
}
