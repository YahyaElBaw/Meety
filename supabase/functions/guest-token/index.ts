import { z } from 'npm:zod@3';
import { broadcastToUser, issueLivekitToken } from '../_shared/callHelpers.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';
import { checkRateLimit } from '../_shared/rateLimit.ts';
import type { MeetingDoc, MeetingGuestDoc } from '../meetings-api/index.ts';

const Schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('enter'),
    slug: z.string().trim().min(6).max(64),
    guestName: z.string().trim().min(1).max(60),
  }),
  z.object({
    action: z.literal('claim'),
    slug: z.string().trim().min(6).max(64),
    guestId: z.string().uuid(),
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
    const body = await req.json();
    const parsed = Schema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: 'Invalid request' }, 400, origin);
    }

    const db = await getMongoDb();
    const clientIp =
      req.headers.get('cf-connecting-ip') ??
      req.headers.get('x-forwarded-for') ??
      'unknown';
    const allowed = await checkRateLimit(
      db,
      `guest-token:${clientIp}:${parsed.data.slug}`,
      20,
      60_000,
    );
    if (!allowed) {
      return jsonResponse(
        { error: 'Too many requests. Please wait a minute and try again.' },
        429,
        origin,
      );
    }

    const meetings = db.collection<MeetingDoc>('meetings');
    const guests = db.collection<MeetingGuestDoc>('meeting_guests');
    const now = new Date().toISOString();

    const meeting = await meetings.findOne({
      slug: parsed.data.slug,
      expiresAt: { $gt: now },
    });
    if (!meeting) {
      return jsonResponse(
        { error: 'This meeting link has expired or does not exist.' },
        404,
        origin,
      );
    }

    if (parsed.data.action === 'enter') {
      const guestId = crypto.randomUUID();
      if (!meeting.lobbyEnabled) {
        const lk = await issueLivekitToken(
          meeting.roomName,
          `guest-${guestId}`,
          parsed.data.guestName,
        );
        return jsonResponse(
          {
            status: 'admitted',
            guestId,
            title: meeting.title,
            roomName: meeting.roomName,
            token: lk.token,
            url: lk.url,
          },
          200,
          origin,
        );
      }

      await guests.insertOne({
        _id: guestId,
        meetingId: meeting._id,
        slug: meeting.slug,
        guestName: parsed.data.guestName,
        status: 'waiting',
        createdAt: now,
      });

      await broadcastToUser(meeting.hostId, 'guest_waiting', {
        meetingId: meeting._id,
        guestId,
        guestName: parsed.data.guestName,
      });

      return jsonResponse(
        {
          status: 'waiting',
          guestId,
          title: meeting.title,
        },
        200,
        origin,
      );
    }

    // claim
    const guest = await guests.findOne({
      _id: parsed.data.guestId,
      meetingId: meeting._id,
    });
    if (!guest) {
      return jsonResponse({ error: 'Guest session not found.' }, 404, origin);
    }
    if (guest.status === 'rejected') {
      return jsonResponse(
        { status: 'rejected', error: 'The host declined your request to join.' },
        403,
        origin,
      );
    }
    if (guest.status !== 'admitted') {
      return jsonResponse({ status: 'waiting' }, 200, origin);
    }

    const lk = await issueLivekitToken(
      meeting.roomName,
      `guest-${guest._id}`,
      guest.guestName,
    );

    return jsonResponse(
      {
        status: 'admitted',
        title: meeting.title,
        roomName: meeting.roomName,
        token: lk.token,
        url: lk.url,
      },
      200,
      origin,
    );
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500, origin);
  }
});
