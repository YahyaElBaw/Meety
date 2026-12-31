import { z } from 'npm:zod@3';
import { AuthError, requireUser } from '../_shared/auth.ts';
import {
  broadcastToUser,
  recordCallHistoryMessage,
  type CallDoc,
} from '../_shared/callHelpers.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';

const EndCallSchema = z.object({
  callId: z.string().uuid(),
  action: z.enum(['decline', 'cancel', 'miss', 'leave']),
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
    const parsed = EndCallSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: 'Invalid request' }, 400, origin);
    }

    const db = await getMongoDb();
    const calls = db.collection<CallDoc>('calls');
    const call = await calls.findOne({
      _id: parsed.data.callId,
      'participants.userId': user.userId,
    });

    if (!call) {
      return jsonResponse({ error: 'Call not found.' }, 404, origin);
    }

    const now = new Date().toISOString();
    const { action } = parsed.data;

    if (action === 'decline' && call.status === 'ringing') {
      await calls.updateOne(
        { _id: call._id, 'participants.userId': user.userId },
        {
          $set: {
            status: 'declined',
            endedAt: now,
            'participants.$.status': 'declined',
            'participants.$.leftAt': now,
          },
        },
      );
    } else if (
      action === 'cancel' &&
      call.status === 'ringing' &&
      call.startedBy === user.userId
    ) {
      await calls.updateOne(
        { _id: call._id },
        {
          $set: {
            status: 'cancelled',
            endedAt: now,
          },
        },
      );
    } else if (action === 'miss' && call.status === 'ringing') {
      await calls.updateOne(
        { _id: call._id },
        {
          $set: {
            status: 'missed',
            endedAt: now,
          },
        },
      );
    } else if (action === 'leave') {
      await calls.updateOne(
        { _id: call._id, 'participants.userId': user.userId },
        {
          $set: {
            'participants.$.status': 'left',
            'participants.$.leftAt': now,
          },
        },
      );

      const refreshed = await calls.findOne({ _id: call._id });
      const isDirectOneToOne = (refreshed?.participants.length ?? 0) <= 2;
      const stillJoined =
        refreshed?.participants.some((p) => p.status === 'joined') ?? false;
      if (
        refreshed &&
        ['ringing', 'active'].includes(refreshed.status) &&
        (isDirectOneToOne || !stillJoined)
      ) {
        const nextStatus =
          refreshed.status === 'ringing' && refreshed.startedBy === user.userId
            ? 'cancelled'
            : 'ended';
        await calls.updateOne(
          { _id: call._id },
          {
            $set: {
              status: nextStatus,
              endedAt: now,
              'participants.$[activeP].status': 'left',
              'participants.$[activeP].leftAt': now,
            },
          },
          {
            arrayFilters: [{ 'activeP.status': { $in: ['joined', 'ringing'] } }],
          },
        );
      }
    }

    const updated = await calls.findOne({ _id: call._id });
    if (
      updated &&
      ['ended', 'missed', 'declined', 'cancelled'].includes(updated.status)
    ) {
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

    return jsonResponse({ status: updated?.status ?? call.status }, 200, origin);
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, err.status, origin);
    }
    return jsonResponse({ error: 'Internal server error' }, 500, origin);
  }
});
