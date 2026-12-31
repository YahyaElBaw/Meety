import { z } from 'npm:zod@3';
import { AuthError, requireUser } from '../_shared/auth.ts';
import { broadcastToUser, issueLivekitToken } from '../_shared/callHelpers.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';

export interface MeetingDoc {
  _id: string;
  slug: string;
  title: string;
  roomName: string;
  hostId: string;
  lobbyEnabled: boolean;
  expiresAt: string;
  createdAt: string;
}

export interface MeetingGuestDoc {
  _id: string;
  meetingId: string;
  slug: string;
  guestName: string;
  status: 'waiting' | 'admitted' | 'rejected';
  createdAt: string;
}

const Schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    title: z.string().trim().min(1).max(80),
    lobbyEnabled: z.boolean().default(true),
  }),
  z.object({ action: z.literal('list') }),
  z.object({
    action: z.literal('joinAsHost'),
    meetingId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('admitGuest'),
    guestId: z.string().uuid(),
    admit: z.boolean(),
  }),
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
      return jsonResponse({ error: 'Invalid request' }, 400, origin);
    }

    const db = await getMongoDb();
    const meetings = db.collection<MeetingDoc>('meetings');
    const guests = db.collection<MeetingGuestDoc>('meeting_guests');
    const now = new Date().toISOString();

    if (parsed.data.action === 'create') {
      const bytes = new Uint8Array(12);
      crypto.getRandomValues(bytes);
      const slug = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      const id = crypto.randomUUID();
      const doc: MeetingDoc = {
        _id: id,
        slug,
        title: parsed.data.title,
        roomName: `meet-${id}`,
        hostId: user.userId,
        lobbyEnabled: parsed.data.lobbyEnabled,
        expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
        createdAt: now,
      };
      await meetings.insertOne(doc);
      return jsonResponse({ meeting: doc }, 200, origin);
    }

    if (parsed.data.action === 'list') {
      const list = await meetings
        .find({ hostId: user.userId, expiresAt: { $gt: now } })
        .sort({ createdAt: -1 })
        .limit(20)
        .toArray();
      const meetingIds = list.map((m) => m._id);
      const waiting =
        meetingIds.length > 0
          ? await guests
              .find({ meetingId: { $in: meetingIds }, status: 'waiting' })
              .toArray()
          : [];
      return jsonResponse({ meetings: list, waitingGuests: waiting }, 200, origin);
    }

    if (parsed.data.action === 'joinAsHost') {
      const meeting = await meetings.findOne({
        _id: parsed.data.meetingId,
        hostId: user.userId,
      });
      if (!meeting) {
        return jsonResponse({ error: 'Meeting not found.' }, 404, origin);
      }
      const profile = await db
        .collection<{ _id: string; displayName: string }>('profiles')
        .findOne({ _id: user.userId });
      const hostName = profile?.displayName || user.fullName || 'Host';
      const lk = await issueLivekitToken(meeting.roomName, user.userId, hostName);
      return jsonResponse(
        {
          meeting,
          token: lk.token,
          url: lk.url,
        },
        200,
        origin,
      );
    }

    // admitGuest
    const guest = await guests.findOne({ _id: parsed.data.guestId });
    if (!guest) {
      return jsonResponse({ error: 'Guest not found.' }, 404, origin);
    }
    const meeting = await meetings.findOne({
      _id: guest.meetingId,
      hostId: user.userId,
    });
    if (!meeting) {
      return jsonResponse({ error: 'Forbidden.' }, 403, origin);
    }

    const nextStatus = parsed.data.admit ? 'admitted' : 'rejected';
    await guests.updateOne(
      { _id: guest._id },
      { $set: { status: nextStatus } },
    );

    await broadcastToUser(
      `guest-${guest._id}`,
      nextStatus === 'admitted' ? 'guest_admitted' : 'guest_rejected',
      { guestId: guest._id, slug: guest.slug },
    );

    return jsonResponse({ status: nextStatus }, 200, origin);
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, err.status, origin);
    }
    return jsonResponse({ error: 'Internal server error' }, 500, origin);
  }
});
