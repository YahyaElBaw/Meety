import { RoomServiceClient, WebhookReceiver } from 'npm:livekit-server-sdk@2';
import {
  broadcastToUser,
  recordCallHistoryMessage,
  type CallDoc,
} from '../_shared/callHelpers.ts';
import { getMongoDb } from '../_shared/mongo.ts';
import type { MeetingDoc, MeetingGuestDoc } from '../meetings-api/index.ts';

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const apiKey = Deno.env.get('LIVEKIT_API_KEY');
  const apiSecret = Deno.env.get('LIVEKIT_API_SECRET');
  if (!apiKey || !apiSecret) {
    return new Response('LiveKit secrets missing', { status: 500 });
  }

  const authHeader = req.headers.get('authorization');
  if (!authHeader) {
    return new Response('Missing signature', { status: 401 });
  }

  const rawBody = await req.text();
  const receiver = new WebhookReceiver(apiKey, apiSecret);

  let event: Awaited<ReturnType<WebhookReceiver['receive']>>;
  try {
    event = await receiver.receive(rawBody, authHeader);
  } catch {
    return new Response('Invalid webhook signature', { status: 401 });
  }

  const db = await getMongoDb();

  // Idempotency guard for repeated webhook deliveries
  if (event.id) {
    try {
      await db.collection<{ _id: string; createdAt: string }>('webhook_events').insertOne({
        _id: event.id,
        createdAt: new Date().toISOString(),
      });
    } catch {
      return new Response('Duplicate event', { status: 200 });
    }
  }

  const roomName = event.room?.name;
  if (!roomName) {
    return new Response('OK', { status: 200 });
  }

  const calls = db.collection<CallDoc>('calls');
  const call = await calls.findOne({ roomName });
  const identity = event.participant?.identity;

  // Enforce removed-participant ban for meetings even if they hold an old token
  if (event.event === 'participant_joined' && identity) {
    const meeting = await db
      .collection<MeetingDoc>('meetings')
      .findOne({ roomName });
    if (meeting) {
      const guestId = identity.startsWith('guest-')
        ? identity.slice('guest-'.length)
        : null;
      const removed = await db.collection<MeetingGuestDoc>('meeting_guests').findOne({
        meetingId: meeting._id,
        status: 'removed',
        ...(guestId ? { _id: guestId } : { userId: identity }),
      });
      if (removed) {
        const lkUrl = Deno.env.get('LIVEKIT_URL');
        if (lkUrl) {
          const httpUrl = lkUrl.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');
          const roomService = new RoomServiceClient(httpUrl, apiKey, apiSecret);
          await roomService.removeParticipant(roomName, identity).catch(() => {});
        }
        return new Response('Removed participant disconnected', { status: 200 });
      }
    }
  }

  if (!call) {
    return new Response('OK', { status: 200 });
  }

  const now = new Date().toISOString();

  if (event.event === 'participant_joined' && identity) {
    await calls.updateOne(
      { _id: call._id, 'participants.userId': identity },
      {
        $set: {
          status: 'active',
          answeredAt: call.answeredAt ?? now,
          'participants.$.status': 'joined',
          'participants.$.joinedAt': now,
        },
      },
    );
  } else if (event.event === 'participant_left' && identity) {
    await calls.updateOne(
      { _id: call._id, 'participants.userId': identity },
      {
        $set: {
          'participants.$.status': 'left',
          'participants.$.leftAt': now,
        },
      },
    );
  } else if (event.event === 'room_finished') {
    const finalStatus = call.answeredAt ? 'ended' : 'missed';
    await calls.updateOne(
      {
        _id: call._id,
        status: { $in: ['ringing', 'active'] },
      },
      {
        $set: {
          status: finalStatus,
          endedAt: now,
        },
      },
    );

    const updated = await calls.findOne({ _id: call._id });
    if (updated) {
      await recordCallHistoryMessage(db, updated);
      await Promise.all(
        updated.participants.map((p) =>
          broadcastToUser(p.userId, 'call_ended', {
            callId: updated._id,
            status: updated.status,
          }),
        ),
      );
    }
  }

  return new Response('OK', { status: 200 });
});
