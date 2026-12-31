import { RoomServiceClient } from 'npm:livekit-server-sdk@2';
import { z } from 'npm:zod@3';
import { AuthError, getServiceSupabase, requireUser } from '../_shared/auth.ts';
import {
  broadcastToUser,
  issueLivekitToken,
  recordCallHistoryMessage,
  type CallDoc,
} from '../_shared/callHelpers.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';
import { sendWebPushToUser } from '../_shared/push.ts';
import { checkRateLimit } from '../_shared/rateLimit.ts';

const StartCallSchema = z.object({
  conversationId: z.string().uuid(),
  type: z.enum(['audio', 'video']),
});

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
    const parsed = StartCallSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse(
        { error: parsed.error.issues[0]?.message ?? 'Invalid request' },
        400,
        origin,
      );
    }

    const db = await getMongoDb();
    const allowed = await checkRateLimit(
      db,
      `start-call:${user.userId}`,
      12,
      60_000,
    );
    if (!allowed) {
      return jsonResponse(
        { error: 'Too many call attempts. Please wait a moment.' },
        429,
        origin,
      );
    }

    const conv = await db.collection<{
      _id: string;
      type: 'direct' | 'group';
      memberIds: string[];
    }>('conversations').findOne({
      _id: parsed.data.conversationId,
      memberIds: user.userId,
    });

    if (!conv) {
      return jsonResponse({ error: 'Conversation not found.' }, 404, origin);
    }

    const otherIds = conv.memberIds.filter((id) => id !== user.userId);
    if (conv.type === 'direct' && otherIds.length === 1) {
      const blocked = await db.collection('contacts').findOne({
        status: 'blocked',
        $or: [
          { ownerId: user.userId, contactId: otherIds[0] },
          { ownerId: otherIds[0], contactId: user.userId },
        ],
      });
      if (blocked) {
        return jsonResponse({ error: 'Cannot call a blocked user.' }, 403, origin);
      }
    }

    const callerProfile = await db
      .collection<{ _id: string; displayName: string; avatarPath?: string | null }>('profiles')
      .findOne({ _id: user.userId });
    const callerName = callerProfile?.displayName || user.fullName || 'Someone';

    let callerAvatarUrl: string | null = null;
    if (callerProfile?.avatarPath) {
      const service = getServiceSupabase();
      const { data } = await service.storage
        .from('avatars')
        .createSignedUrl(callerProfile.avatarPath, 3600);
      callerAvatarUrl = data?.signedUrl ?? null;
    }

    const calls = db.collection<CallDoc>('calls');
    const now = new Date().toISOString();

    // Check for an existing active/ringing call in this conversation
    let existing = await calls.findOne({
      conversationId: conv._id,
      status: { $in: ['ringing', 'active'] },
    });

    if (existing) {
      const ageMs = Date.now() - new Date(existing.createdAt).getTime();
      let stale = false;

      if (existing.status === 'ringing' && ageMs > 45_000) {
        await calls.updateOne(
          { _id: existing._id },
          { $set: { status: 'missed', endedAt: now } },
        );
        const updated = await calls.findOne({ _id: existing._id });
        if (updated) await recordCallHistoryMessage(db, updated);
        stale = true;
      } else if (existing.status === 'ringing' && existing.startedBy === user.userId) {
        // Caller closed/restarted and is calling again -> cancel previous ringing attempt
        await calls.updateOne(
          { _id: existing._id },
          { $set: { status: 'cancelled', endedAt: now } },
        );
        const updated = await calls.findOne({ _id: existing._id });
        if (updated) await recordCallHistoryMessage(db, updated);
        stale = true;
      } else if (existing.status === 'active') {
        // Verify with LiveKit whether the room is still alive
        const apiKey = Deno.env.get('LIVEKIT_API_KEY');
        const apiSecret = Deno.env.get('LIVEKIT_API_SECRET');
        const lkUrl = Deno.env.get('LIVEKIT_URL');
        if (apiKey && apiSecret && lkUrl) {
          try {
            const httpUrl = lkUrl.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');
            const roomService = new RoomServiceClient(httpUrl, apiKey, apiSecret);
            const rooms = await roomService.listRooms([existing.roomName]);
            if (rooms.length === 0 || rooms[0].numParticipants === 0) {
              await calls.updateOne(
                { _id: existing._id },
                { $set: { status: 'ended', endedAt: now } },
              );
              const updated = await calls.findOne({ _id: existing._id });
              if (updated) await recordCallHistoryMessage(db, updated);
              stale = true;
            }
          } catch {
            // If LiveKit check fails, fall through to normal behavior
          }
        }
      }

      if (stale) {
        existing = null;
      }
    }

    if (existing) {
      if (existing.startedBy === user.userId) {
        return jsonResponse(
          { error: 'A call is already in progress in this conversation.' },
          409,
          origin,
        );
      }

      // Simultaneous call: join the other user's ringing call seamlessly
      await calls.updateOne(
        { _id: existing._id, 'participants.userId': user.userId },
        {
          $set: {
            status: 'active',
            answeredAt: existing.answeredAt ?? now,
            'participants.$.status': 'joined',
            'participants.$.joinedAt': now,
          },
        },
      );

      for (const participant of existing.participants) {
        await broadcastToUser(participant.userId, 'call_answered', {
          callId: existing._id,
          answeredBy: user.userId,
        });
      }

      const lk = await issueLivekitToken(
        existing.roomName,
        user.userId,
        callerName,
      );

      return jsonResponse(
        {
          callId: existing._id,
          roomName: existing.roomName,
          token: lk.token,
          url: lk.url,
          joinedExisting: true,
        },
        200,
        origin,
      );
    }

    const callId = crypto.randomUUID();
    const roomName = `meety-${callId}`;
    const newCall: CallDoc = {
      _id: callId,
      conversationId: conv._id,
      roomName,
      type: parsed.data.type,
      status: 'ringing',
      startedBy: user.userId,
      participants: [
        { userId: user.userId, status: 'joined', joinedAt: now },
        ...otherIds.map((id) => ({ userId: id, status: 'invited' as const })),
      ],
      createdAt: now,
    };

    await calls.insertOne(newCall);

    const lk = await issueLivekitToken(roomName, user.userId, callerName);

    // Notify all invited users on their private Realtime channels + Web Push
    await Promise.all(
      otherIds.map(async (id) => {
        await broadcastToUser(id, 'call_invite', {
          callId,
          conversationId: conv._id,
          roomName,
          callType: parsed.data.type,
          callerId: user.userId,
          callerName,
          callerAvatarUrl,
        });
        await sendWebPushToUser(db, id, {
          title: callerName,
          body:
            parsed.data.type === 'video'
              ? 'Incoming video call'
              : 'Incoming audio call',
          url: `/?incomingCall=${callId}`,
          tag: `call-${callId}`,
          callId,
        });
      }),
    );

    return jsonResponse(
      {
        callId,
        roomName,
        token: lk.token,
        url: lk.url,
        joinedExisting: false,
      },
      200,
      origin,
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, err.status, origin);
    }
    return jsonResponse({ error: 'Internal server error' }, 500, origin);
  }
});
