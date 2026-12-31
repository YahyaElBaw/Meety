import { z } from 'npm:zod@3';
import { AuthError, requireUser } from '../_shared/auth.ts';
import { broadcastToUser, issueLivekitToken } from '../_shared/callHelpers.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';
import { sendWebPushToUser } from '../_shared/push.ts';

export const DEFAULT_MAX_PARTICIPANTS = 12;

export interface MeetingDoc {
  _id: string;
  code: string;
  slug: string;
  title: string;
  description?: string | null;
  roomName: string;
  hostId: string;
  invitedUserIds?: string[];
  reminderSent?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  timeZone?: string | null;
  status: 'scheduled' | 'live' | 'ended' | 'cancelled';
  lobbyEnabled: boolean;
  locked?: boolean;
  sharePolicy?: 'everyone' | 'host';
  maxParticipants?: number;
  expiresAt: string;
  createdAt: string;
  endedAt?: string | null;
}

export interface MeetingGuestDoc {
  _id: string;
  meetingId: string;
  slug: string;
  userId?: string | null;
  guestName: string;
  role?: 'host' | 'cohost' | 'participant';
  status: 'waiting' | 'admitted' | 'rejected' | 'removed' | 'left';
  createdAt: string;
}

const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

function generateMeetingCode(): string {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  let chars = '';
  for (let i = 0; i < 10; i += 1) {
    chars += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `${chars.slice(0, 3)}-${chars.slice(3, 7)}-${chars.slice(7, 10)}`;
}

const Schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    title: z.string().trim().min(1).max(80),
    description: z.string().trim().max(500).optional(),
    lobbyEnabled: z.boolean().default(true),
    startsAt: z.string().optional(),
    endsAt: z.string().optional(),
    timeZone: z.string().max(64).optional(),
    invitedUserIds: z.array(z.string().uuid()).max(20).optional(),
    instant: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('update'),
    meetingId: z.string().uuid(),
    title: z.string().trim().min(1).max(80),
    description: z.string().trim().max(500).optional(),
    lobbyEnabled: z.boolean().optional(),
    startsAt: z.string().optional(),
    endsAt: z.string().optional(),
    timeZone: z.string().max(64).optional(),
    invitedUserIds: z.array(z.string().uuid()).max(20).optional(),
  }),
  z.object({
    action: z.literal('cancel'),
    meetingId: z.string().uuid(),
  }),
  z.object({ action: z.literal('sendReminders') }),
  z.object({ action: z.literal('list') }),
  z.object({
    action: z.literal('joinAsHost'),
    meetingId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('joinByCode'),
    code: z.string().trim().min(6).max(64),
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
      const code = generateMeetingCode();
      const id = crypto.randomUUID();
      const isInstant = parsed.data.instant ?? !parsed.data.startsAt;
      const invitedUserIds = Array.from(
        new Set(
          (parsed.data.invitedUserIds ?? []).filter((uid) => uid !== user.userId),
        ),
      );

      const doc: MeetingDoc = {
        _id: id,
        code,
        slug: code,
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        roomName: `meet-${id}`,
        hostId: user.userId,
        invitedUserIds,
        reminderSent: false,
        startsAt: parsed.data.startsAt ?? now,
        endsAt: parsed.data.endsAt ?? null,
        timeZone: parsed.data.timeZone ?? 'UTC',
        status: isInstant ? 'live' : 'scheduled',
        lobbyEnabled: parsed.data.lobbyEnabled,
        locked: false,
        sharePolicy: 'everyone',
        maxParticipants: DEFAULT_MAX_PARTICIPANTS,
        expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
        createdAt: now,
      };
      await meetings.insertOne(doc);

      if (!isInstant && invitedUserIds.length > 0) {
        await Promise.all(
          invitedUserIds.map((uid) =>
            sendWebPushToUser(db, uid, {
              title: `Meeting invite: ${doc.title}`,
              body: doc.startsAt
                ? `Starts at ${new Date(doc.startsAt).toUTCString()}`
                : 'You are invited to a meeting',
              url: `/m/${doc.code}`,
              tag: `meeting-invite-${doc._id}`,
            }),
          ),
        );
      }

      if (isInstant) {
        const profile = await db
          .collection<{ _id: string; displayName: string }>('profiles')
          .findOne({ _id: user.userId });
        const hostName = profile?.displayName || user.fullName || 'Host';
        const lk = await issueLivekitToken(doc.roomName, user.userId, hostName);
        return jsonResponse(
          { meeting: doc, token: lk.token, url: lk.url },
          200,
          origin,
        );
      }

      return jsonResponse({ meeting: doc }, 200, origin);
    }

    if (parsed.data.action === 'update') {
      const existing = await meetings.findOne({
        _id: parsed.data.meetingId,
        hostId: user.userId,
      });
      if (!existing) {
        return jsonResponse({ error: 'Meeting not found.' }, 404, origin);
      }
      const nextInvited = parsed.data.invitedUserIds
        ? Array.from(
            new Set(parsed.data.invitedUserIds.filter((uid) => uid !== user.userId)),
          )
        : existing.invitedUserIds ?? [];

      await meetings.updateOne(
        { _id: existing._id },
        {
          $set: {
            title: parsed.data.title,
            description: parsed.data.description ?? existing.description ?? null,
            lobbyEnabled: parsed.data.lobbyEnabled ?? existing.lobbyEnabled,
            startsAt: parsed.data.startsAt ?? existing.startsAt,
            endsAt: parsed.data.endsAt ?? existing.endsAt,
            timeZone: parsed.data.timeZone ?? existing.timeZone,
            invitedUserIds: nextInvited,
            reminderSent: false,
          },
        },
      );

      await Promise.all(
        nextInvited.map((uid) =>
          sendWebPushToUser(db, uid, {
            title: `Meeting updated: ${parsed.data.title}`,
            body: 'Check the updated time in Meety',
            url: `/m/${existing.code}`,
            tag: `meeting-update-${existing._id}`,
          }),
        ),
      );

      return jsonResponse({ ok: true }, 200, origin);
    }

    if (parsed.data.action === 'cancel') {
      const existing = await meetings.findOne({
        _id: parsed.data.meetingId,
        hostId: user.userId,
      });
      if (!existing) {
        return jsonResponse({ error: 'Meeting not found.' }, 404, origin);
      }
      await meetings.updateOne(
        { _id: existing._id },
        { $set: { status: 'cancelled', endedAt: now } },
      );

      await Promise.all(
        (existing.invitedUserIds ?? []).map((uid) =>
          sendWebPushToUser(db, uid, {
            title: `Meeting cancelled: ${existing.title}`,
            body: 'The host cancelled this scheduled meeting.',
            url: '/',
            tag: `meeting-cancel-${existing._id}`,
          }),
        ),
      );

      return jsonResponse({ ok: true }, 200, origin);
    }

    if (parsed.data.action === 'sendReminders') {
      const tenMinFromNow = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const due = await meetings
        .find({
          status: 'scheduled',
          reminderSent: { $ne: true },
          startsAt: { $gt: now, $lte: tenMinFromNow },
          $or: [{ hostId: user.userId }, { invitedUserIds: user.userId }],
        })
        .toArray();

      for (const m of due) {
        await meetings.updateOne({ _id: m._id }, { $set: { reminderSent: true } });
        const targets = [m.hostId, ...(m.invitedUserIds ?? [])];
        await Promise.all(
          targets.map((uid) =>
            sendWebPushToUser(db, uid, {
              title: `Starting soon: ${m.title}`,
              body: 'Your meeting starts in 10 minutes.',
              url: `/m/${m.code}`,
              tag: `meeting-reminder-${m._id}`,
            }),
          ),
        );
      }
      return jsonResponse({ count: due.length }, 200, origin);
    }

    if (parsed.data.action === 'list') {
      const all = await meetings
        .find({
          $or: [{ hostId: user.userId }, { invitedUserIds: user.userId }],
        })
        .sort({ createdAt: -1 })
        .limit(40)
        .toArray();

      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const endOfToday = new Date(startOfToday);
      endOfToday.setDate(endOfToday.getDate() + 1);

      const today: MeetingDoc[] = [];
      const upcoming: MeetingDoc[] = [];
      const recent: MeetingDoc[] = [];

      for (const m of all) {
        if (m.status === 'ended' || m.status === 'cancelled') {
          recent.push(m);
        } else {
          const start = new Date(m.startsAt ?? m.createdAt);
          if (start >= endOfToday) {
            upcoming.push(m);
          } else {
            today.push(m);
          }
        }
      }

      const activeIds = [...today, ...upcoming].map((m) => m._id);
      const waiting =
        activeIds.length > 0
          ? await guests
              .find({ meetingId: { $in: activeIds }, status: 'waiting' })
              .toArray()
          : [];

      return jsonResponse(
        {
          meetings: [...today, ...upcoming],
          today,
          upcoming,
          recent,
          waitingGuests: waiting,
        },
        200,
        origin,
      );
    }

    if (parsed.data.action === 'joinAsHost') {
      const meeting = await meetings.findOne({
        _id: parsed.data.meetingId,
        hostId: user.userId,
      });
      if (!meeting) {
        return jsonResponse({ error: 'Meeting not found.' }, 404, origin);
      }
      if (meeting.status === 'scheduled') {
        await meetings.updateOne(
          { _id: meeting._id },
          { $set: { status: 'live' } },
        );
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

    if (parsed.data.action === 'joinByCode') {
      const meeting = await meetings.findOne({
        $or: [{ code: parsed.data.code }, { slug: parsed.data.code }],
        expiresAt: { $gt: now },
        status: { $ne: 'cancelled' },
      });
      if (!meeting) {
        return jsonResponse(
          { error: 'This meeting code is invalid or has expired.' },
          404,
          origin,
        );
      }

      const removed = await guests.findOne({
        meetingId: meeting._id,
        userId: user.userId,
        status: 'removed',
      });
      if (removed) {
        return jsonResponse(
          { error: 'You were removed from this meeting.' },
          403,
          origin,
        );
      }

      const profile = await db
        .collection<{ _id: string; displayName: string }>('profiles')
        .findOne({ _id: user.userId });
      const displayName = profile?.displayName || user.fullName || 'Participant';

      if (meeting.hostId === user.userId || !meeting.lobbyEnabled) {
        if (meeting.locked && meeting.hostId !== user.userId) {
          return jsonResponse({ error: 'This meeting is locked.' }, 403, origin);
        }
        const lk = await issueLivekitToken(
          meeting.roomName,
          user.userId,
          displayName,
        );
        return jsonResponse(
          {
            status: 'admitted',
            meeting,
            token: lk.token,
            url: lk.url,
          },
          200,
          origin,
        );
      }

      // Check if already admitted
      const existingGuest = await guests.findOne({
        meetingId: meeting._id,
        userId: user.userId,
      });
      if (existingGuest?.status === 'admitted') {
        const lk = await issueLivekitToken(
          meeting.roomName,
          user.userId,
          displayName,
        );
        return jsonResponse(
          { status: 'admitted', meeting, token: lk.token, url: lk.url },
          200,
          origin,
        );
      }

      const guestId = existingGuest?._id ?? crypto.randomUUID();
      await guests.updateOne(
        { _id: guestId },
        {
          $set: {
            meetingId: meeting._id,
            slug: meeting.code,
            userId: user.userId,
            guestName: displayName,
            status: 'waiting',
          },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true },
      );

      await broadcastToUser(meeting.hostId, 'guest_waiting', {
        meetingId: meeting._id,
        guestId,
        guestName: displayName,
      });

      return jsonResponse(
        { status: 'waiting', guestId, meeting },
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
