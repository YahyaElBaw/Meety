import { z } from 'npm:zod@3';
import { AuthError, getServiceSupabase, requireUser } from '../_shared/auth.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';
import { checkRateLimit } from '../_shared/rateLimit.ts';

interface ContactDoc {
  ownerId: string;
  contactId: string;
  status: 'pending' | 'accepted' | 'blocked';
  createdAt: string;
  updatedAt: string;
}

interface ProfileDoc {
  _id: string;
  username?: string | null;
  displayName: string;
  avatarPath?: string | null;
}

interface InviteDoc {
  code: string;
  creatorId: string;
  expiresAt: string;
  createdAt: string;
}

const ActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list') }),
  z.object({
    action: z.literal('addByUsername'),
    username: z.string().trim().toLowerCase().min(1).max(30),
  }),
  z.object({
    action: z.literal('respond'),
    requesterId: z.string().uuid(),
    accept: z.boolean(),
  }),
  z.object({
    action: z.literal('block'),
    targetUserId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('unblock'),
    targetUserId: z.string().uuid(),
  }),
  z.object({ action: z.literal('createInvite') }),
  z.object({
    action: z.literal('acceptInvite'),
    code: z.string().trim().min(6).max(64),
  }),
]);

async function enrichProfiles(
  db: Awaited<ReturnType<typeof getMongoDb>>,
  userIds: string[],
) {
  if (userIds.length === 0) return new Map<string, Record<string, unknown>>();
  const docs = await db
    .collection<ProfileDoc>('profiles')
    .find({ _id: { $in: userIds } })
    .toArray();

  const service = getServiceSupabase();
  const map = new Map<string, Record<string, unknown>>();

  await Promise.all(
    docs.map(async (p) => {
      let avatarUrl: string | null = null;
      if (p.avatarPath) {
        const { data } = await service.storage
          .from('avatars')
          .createSignedUrl(p.avatarPath, 3600);
        avatarUrl = data?.signedUrl ?? null;
      }
      map.set(p._id, {
        id: p._id,
        username: p.username ?? null,
        displayName: p.displayName,
        avatarUrl,
      });
    }),
  );

  return map;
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
    const parsed = ActionSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse(
        { error: parsed.error.issues[0]?.message ?? 'Invalid request' },
        400,
        origin,
      );
    }

    const db = await getMongoDb();
    const contacts = db.collection<ContactDoc>('contacts');
    const profiles = db.collection<ProfileDoc>('profiles');
    const invites = db.collection<InviteDoc>('invites');
    const now = new Date().toISOString();

    if (parsed.data.action === 'list') {
      const rows = await contacts
        .find({
          $or: [{ ownerId: user.userId }, { contactId: user.userId }],
        })
        .toArray();

      const otherIds = new Set<string>();
      for (const r of rows) {
        otherIds.add(r.ownerId === user.userId ? r.contactId : r.ownerId);
      }
      const profileMap = await enrichProfiles(db, Array.from(otherIds));

      const accepted: unknown[] = [];
      const incoming: unknown[] = [];
      const outgoing: unknown[] = [];
      const blocked: unknown[] = [];

      for (const r of rows) {
        const otherId = r.ownerId === user.userId ? r.contactId : r.ownerId;
        const profile = profileMap.get(otherId);
        if (!profile) continue;

        if (r.status === 'accepted' && r.ownerId === user.userId) {
          accepted.push({ ...profile, status: 'accepted' });
        } else if (r.status === 'pending' && r.contactId === user.userId) {
          incoming.push({ ...profile, status: 'pending' });
        } else if (r.status === 'pending' && r.ownerId === user.userId) {
          outgoing.push({ ...profile, status: 'pending' });
        } else if (r.status === 'blocked' && r.ownerId === user.userId) {
          blocked.push({ ...profile, status: 'blocked' });
        }
      }

      return jsonResponse(
        { accepted, incoming, outgoing, blocked },
        200,
        origin,
      );
    }

    if (parsed.data.action === 'addByUsername') {
      const allowed = await checkRateLimit(
        db,
        `contacts-add:${user.userId}`,
        20,
        60_000,
      );
      if (!allowed) {
        return jsonResponse({ error: 'Too many requests. Please wait.' }, 429, origin);
      }
      const clean = parsed.data.username.replace(/^@+/, '');
      const target = await profiles.findOne({
        username: clean,
        _id: { $ne: user.userId },
      });
      if (!target) {
        return jsonResponse({ error: 'No user found with that username.' }, 404, origin);
      }

      const existingBlock = await contacts.findOne({
        status: 'blocked',
        $or: [
          { ownerId: user.userId, contactId: target._id },
          { ownerId: target._id, contactId: user.userId },
        ],
      });
      if (existingBlock) {
        return jsonResponse({ error: 'Cannot add this user.' }, 403, origin);
      }

      const reversePending = await contacts.findOne({
        ownerId: target._id,
        contactId: user.userId,
        status: 'pending',
      });

      if (reversePending) {
        await Promise.all([
          contacts.updateOne(
            { ownerId: target._id, contactId: user.userId },
            { $set: { status: 'accepted', updatedAt: now } },
          ),
          contacts.updateOne(
            { ownerId: user.userId, contactId: target._id },
            {
              $set: { status: 'accepted', updatedAt: now },
              $setOnInsert: { createdAt: now },
            },
            { upsert: true },
          ),
        ]);
        return jsonResponse({ status: 'accepted' }, 200, origin);
      }

      await contacts.updateOne(
        { ownerId: user.userId, contactId: target._id },
        {
          $set: { status: 'pending', updatedAt: now },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true },
      );

      return jsonResponse({ status: 'pending' }, 200, origin);
    }

    if (parsed.data.action === 'respond') {
      const { requesterId, accept } = parsed.data;
      if (accept) {
        const res = await contacts.updateOne(
          { ownerId: requesterId, contactId: user.userId, status: 'pending' },
          { $set: { status: 'accepted', updatedAt: now } },
        );
        if (res.matchedCount === 0) {
          return jsonResponse({ error: 'Request not found.' }, 404, origin);
        }
        await contacts.updateOne(
          { ownerId: user.userId, contactId: requesterId },
          {
            $set: { status: 'accepted', updatedAt: now },
            $setOnInsert: { createdAt: now },
          },
          { upsert: true },
        );
        return jsonResponse({ status: 'accepted' }, 200, origin);
      }

      await contacts.deleteOne({
        ownerId: requesterId,
        contactId: user.userId,
        status: 'pending',
      });
      return jsonResponse({ status: 'declined' }, 200, origin);
    }

    if (parsed.data.action === 'block') {
      const { targetUserId } = parsed.data;
      if (targetUserId === user.userId) {
        return jsonResponse({ error: 'Cannot block yourself.' }, 400, origin);
      }
      await contacts.deleteOne({
        ownerId: targetUserId,
        contactId: user.userId,
        status: { $ne: 'blocked' },
      });
      await contacts.updateOne(
        { ownerId: user.userId, contactId: targetUserId },
        {
          $set: { status: 'blocked', updatedAt: now },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true },
      );
      return jsonResponse({ status: 'blocked' }, 200, origin);
    }

    if (parsed.data.action === 'unblock') {
      await contacts.deleteOne({
        ownerId: user.userId,
        contactId: parsed.data.targetUserId,
        status: 'blocked',
      });
      return jsonResponse({ status: 'unblocked' }, 200, origin);
    }

    if (parsed.data.action === 'createInvite') {
      const allowed = await checkRateLimit(
        db,
        `contacts-invite:${user.userId}`,
        10,
        60_000,
      );
      if (!allowed) {
        return jsonResponse({ error: 'Too many invites created. Please wait.' }, 429, origin);
      }
      const bytes = new Uint8Array(12);
      crypto.getRandomValues(bytes);
      const code = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();

      await invites.insertOne({
        code,
        creatorId: user.userId,
        expiresAt,
        createdAt: now,
      });

      return jsonResponse({ code, expiresAt }, 200, origin);
    }

    // acceptInvite
    const invite = await invites.findOne({ code: parsed.data.code });
    if (!invite || invite.expiresAt < now) {
      return jsonResponse({ error: 'Invite link is invalid or expired.' }, 404, origin);
    }
    if (invite.creatorId === user.userId) {
      return jsonResponse({ error: 'You cannot accept your own invite link.' }, 400, origin);
    }

    const blocked = await contacts.findOne({
      status: 'blocked',
      $or: [
        { ownerId: user.userId, contactId: invite.creatorId },
        { ownerId: invite.creatorId, contactId: user.userId },
      ],
    });
    if (blocked) {
      return jsonResponse({ error: 'Cannot connect with this user.' }, 403, origin);
    }

    await Promise.all([
      contacts.updateOne(
        { ownerId: user.userId, contactId: invite.creatorId },
        {
          $set: { status: 'accepted', updatedAt: now },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true },
      ),
      contacts.updateOne(
        { ownerId: invite.creatorId, contactId: user.userId },
        {
          $set: { status: 'accepted', updatedAt: now },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true },
      ),
    ]);

    return jsonResponse(
      { status: 'accepted', inviterId: invite.creatorId },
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
