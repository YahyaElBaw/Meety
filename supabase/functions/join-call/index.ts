import { z } from 'npm:zod@3';
import { AuthError, getServiceSupabase, requireUser } from '../_shared/auth.ts';
import {
  broadcastToUser,
  issueLivekitToken,
  type CallDoc,
} from '../_shared/callHelpers.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';

const JoinCallSchema = z.object({
  callId: z.string().uuid(),
  action: z.enum(['join', 'getRinging']).optional(),
  deviceId: z.string().max(128).optional(),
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
    const parsed = JoinCallSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: 'Invalid callId' }, 400, origin);
    }

    const db = await getMongoDb();
    const calls = db.collection<CallDoc>('calls');
    const call = await calls.findOne({
      _id: parsed.data.callId,
      'participants.userId': user.userId,
    });

    if (!call || !['ringing', 'active'].includes(call.status)) {
      return jsonResponse({ error: 'Call is no longer available.' }, 410, origin);
    }

    if (parsed.data.action === 'getRinging') {
      const caller = await db
        .collection<{ _id: string; displayName: string; avatarPath?: string | null }>('profiles')
        .findOne({ _id: call.startedBy });
      let callerAvatarUrl: string | null = null;
      if (caller?.avatarPath) {
        const service = getServiceSupabase();
        const { data } = await service.storage
          .from('avatars')
          .createSignedUrl(caller.avatarPath, 3600);
        callerAvatarUrl = data?.signedUrl ?? null;
      }

      return jsonResponse(
        {
          call: {
            callId: call._id,
            conversationId: call.conversationId,
            roomName: call.roomName,
            callType: call.type,
            peerId: call.startedBy,
            peerName: caller?.displayName || 'Caller',
            peerAvatarUrl: callerAvatarUrl,
          },
        },
        200,
        origin,
      );
    }

    const now = new Date().toISOString();
    await calls.updateOne(
      { _id: call._id, 'participants.userId': user.userId },
      {
        $set: {
          status: 'active',
          answeredAt: call.answeredAt ?? now,
          'participants.$.status': 'joined',
          'participants.$.joinedAt': now,
        },
      },
    );

    // Stop ringing on all other devices
    await Promise.all(
      call.participants.map((p) =>
        broadcastToUser(p.userId, 'call_answered', {
          callId: call._id,
          answeredBy: user.userId,
          deviceId: parsed.data.deviceId,
        }),
      ),
    );

    const profile = await db
      .collection<{ _id: string; displayName: string }>('profiles')
      .findOne({ _id: user.userId });
    const displayName = profile?.displayName || user.fullName || 'User';

    const lk = await issueLivekitToken(call.roomName, user.userId, displayName);

    return jsonResponse(
      {
        callId: call._id,
        roomName: call.roomName,
        token: lk.token,
        url: lk.url,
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
