import { RoomServiceClient, TrackType } from 'npm:livekit-server-sdk@2';
import { z } from 'npm:zod@3';
import { AuthError, requireUser } from '../_shared/auth.ts';
import { broadcastToUser } from '../_shared/callHelpers.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';
import type { MeetingDoc, MeetingGuestDoc } from '../meetings-api/index.ts';

const Schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('state'),
    meetingId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('admitOne'),
    meetingId: z.string().uuid(),
    guestId: z.string().uuid(),
    admit: z.boolean(),
  }),
  z.object({
    action: z.literal('admitAll'),
    meetingId: z.string().uuid(),
    admit: z.boolean(),
  }),
  z.object({
    action: z.literal('muteOne'),
    meetingId: z.string().uuid(),
    identity: z.string().min(1),
  }),
  z.object({
    action: z.literal('muteAll'),
    meetingId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('askUnmute'),
    meetingId: z.string().uuid(),
    identity: z.string().min(1),
  }),
  z.object({
    action: z.literal('remove'),
    meetingId: z.string().uuid(),
    identity: z.string().min(1),
  }),
  z.object({
    action: z.literal('setLocked'),
    meetingId: z.string().uuid(),
    locked: z.boolean(),
  }),
  z.object({
    action: z.literal('setSharePolicy'),
    meetingId: z.string().uuid(),
    sharePolicy: z.enum(['everyone', 'host']),
  }),
  z.object({
    action: z.literal('setCohost'),
    meetingId: z.string().uuid(),
    userId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('endForEveryone'),
    meetingId: z.string().uuid(),
  }),
]);

function getRoomService(): RoomServiceClient | null {
  const apiKey = Deno.env.get('LIVEKIT_API_KEY');
  const apiSecret = Deno.env.get('LIVEKIT_API_SECRET');
  const lkUrl = Deno.env.get('LIVEKIT_URL');
  if (!apiKey || !apiSecret || !lkUrl) return null;
  const httpUrl = lkUrl.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');
  return new RoomServiceClient(httpUrl, apiKey, apiSecret);
}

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

    const meeting = await meetings.findOne({ _id: parsed.data.meetingId });
    if (!meeting) {
      return jsonResponse({ error: 'Meeting not found.' }, 404, origin);
    }

    const isHost = meeting.hostId === user.userId;
    const cohostDoc = isHost
      ? null
      : await guests.findOne({
          meetingId: meeting._id,
          userId: user.userId,
          role: 'cohost',
          status: 'admitted',
        });

    if (!isHost && !cohostDoc) {
      return jsonResponse(
        { error: 'Only the host or co-host can perform this action.' },
        403,
        origin,
      );
    }

    if (parsed.data.action === 'state') {
      const waitingGuests = await guests
        .find({ meetingId: meeting._id, status: 'waiting' })
        .toArray();
      return jsonResponse(
        {
          locked: Boolean(meeting.locked),
          sharePolicy: meeting.sharePolicy ?? 'everyone',
          waitingGuests,
        },
        200,
        origin,
      );
    }

    if (parsed.data.action === 'admitOne') {
      const guest = await guests.findOne({
        _id: parsed.data.guestId,
        meetingId: meeting._id,
      });
      if (!guest) {
        return jsonResponse({ error: 'Guest not found.' }, 404, origin);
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
    }

    if (parsed.data.action === 'admitAll') {
      const waiting = await guests
        .find({ meetingId: meeting._id, status: 'waiting' })
        .toArray();
      const nextStatus = parsed.data.admit ? 'admitted' : 'rejected';
      await guests.updateMany(
        { meetingId: meeting._id, status: 'waiting' },
        { $set: { status: nextStatus } },
      );
      await Promise.all(
        waiting.map((g) =>
          broadcastToUser(
            `guest-${g._id}`,
            nextStatus === 'admitted' ? 'guest_admitted' : 'guest_rejected',
            { guestId: g._id, slug: g.slug },
          ),
        ),
      );
      return jsonResponse({ count: waiting.length, status: nextStatus }, 200, origin);
    }

    const roomService = getRoomService();

    if (parsed.data.action === 'muteOne' && roomService) {
      const p = await roomService.getParticipant(
        meeting.roomName,
        parsed.data.identity,
      );
      for (const track of p.tracks ?? []) {
        if (track.type === TrackType.AUDIO && track.sid) {
          await roomService.mutePublishedTrack(
            meeting.roomName,
            parsed.data.identity,
            track.sid,
            true,
          );
        }
      }
      return jsonResponse({ ok: true }, 200, origin);
    }

    if (parsed.data.action === 'muteAll' && roomService) {
      const list = await roomService.listParticipants(meeting.roomName);
      await Promise.all(
        list
          .filter((p) => p.identity !== user.userId)
          .flatMap((p) =>
            (p.tracks ?? [])
              .filter((t) => t.type === TrackType.AUDIO && t.sid)
              .map((t) =>
                roomService.mutePublishedTrack(
                  meeting.roomName,
                  p.identity,
                  t.sid,
                  true,
                ),
              ),
          ),
      );
      return jsonResponse({ ok: true }, 200, origin);
    }

    if (parsed.data.action === 'askUnmute' && roomService) {
      const bytes = new TextEncoder().encode(
        JSON.stringify({
          type: 'ask_unmute',
          targetIdentity: parsed.data.identity,
        }),
      );
      await roomService.sendData(meeting.roomName, bytes, 1, {
        destinationIdentities: [parsed.data.identity],
      });
      return jsonResponse({ ok: true }, 200, origin);
    }

    if (parsed.data.action === 'remove') {
      const target = parsed.data.identity;
      const guestId = target.startsWith('guest-')
        ? target.slice('guest-'.length)
        : null;

      if (guestId) {
        await guests.updateOne(
          { _id: guestId, meetingId: meeting._id },
          { $set: { status: 'removed' } },
        );
      } else {
        await guests.updateOne(
          { meetingId: meeting._id, userId: target },
          {
            $set: { status: 'removed', slug: meeting.code },
            $setOnInsert: {
              _id: crypto.randomUUID(),
              guestName: 'Removed user',
              createdAt: new Date().toISOString(),
            },
          },
          { upsert: true },
        );
      }

      if (roomService) {
        await roomService.removeParticipant(meeting.roomName, target).catch(() => {});
      }
      return jsonResponse({ ok: true }, 200, origin);
    }

    if (parsed.data.action === 'setLocked') {
      await meetings.updateOne(
        { _id: meeting._id },
        { $set: { locked: parsed.data.locked } },
      );
      return jsonResponse({ locked: parsed.data.locked }, 200, origin);
    }

    if (parsed.data.action === 'setSharePolicy') {
      await meetings.updateOne(
        { _id: meeting._id },
        { $set: { sharePolicy: parsed.data.sharePolicy } },
      );
      return jsonResponse(
        { sharePolicy: parsed.data.sharePolicy },
        200,
        origin,
      );
    }

    if (parsed.data.action === 'setCohost') {
      if (!isHost) {
        return jsonResponse({ error: 'Only the host can name a co-host.' }, 403, origin);
      }
      await guests.updateOne(
        { meetingId: meeting._id, userId: parsed.data.userId },
        {
          $set: { role: 'cohost', status: 'admitted', slug: meeting.code },
          $setOnInsert: {
            _id: crypto.randomUUID(),
            guestName: 'Co-host',
            createdAt: new Date().toISOString(),
          },
        },
        { upsert: true },
      );
      return jsonResponse({ ok: true }, 200, origin);
    }

    // endForEveryone
    const now = new Date().toISOString();
    await meetings.updateOne(
      { _id: meeting._id },
      { $set: { status: 'ended', endedAt: now } },
    );
    if (roomService) {
      await roomService.deleteRoom(meeting.roomName).catch(() => {});
    }
    return jsonResponse({ status: 'ended' }, 200, origin);
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, err.status, origin);
    }
    return jsonResponse({ error: 'Internal server error' }, 500, origin);
  }
});
