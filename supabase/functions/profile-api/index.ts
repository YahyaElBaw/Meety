import { z } from 'npm:zod@3';
import { AuthError, getServiceSupabase, requireUser } from '../_shared/auth.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';

interface ProfileDoc {
  _id: string;
  username?: string | null;
  displayName: string;
  avatarPath?: string | null;
  lastSeenAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

const ActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('me') }),
  z.object({ action: z.literal('getAvatarUploadUrl') }),
  z.object({
    action: z.literal('upsert'),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{3,30}$/, 'Use 3–30 lowercase letters, numbers, or underscores.'),
    displayName: z.string().trim().min(1, 'Display name is required.').max(60),
    avatarPath: z.string().trim().nullable().optional(),
  }),
  z.object({
    action: z.literal('lookup'),
    username: z.string().trim().toLowerCase().min(1).max(30),
  }),
  z.object({
    action: z.literal('search'),
    query: z.string().trim().min(2).max(40),
  }),
]);

async function signAvatarUrl(avatarPath?: string | null): Promise<string | null> {
  if (!avatarPath) return null;
  const service = getServiceSupabase();
  const { data } = await service.storage
    .from('avatars')
    .createSignedUrl(avatarPath, 3600);
  return data?.signedUrl ?? null;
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
    const profiles = db.collection<ProfileDoc>('profiles');
    const now = new Date().toISOString();

    if (parsed.data.action === 'me') {
      let profile = await profiles.findOne({ _id: user.userId });
      if (!profile) {
        const doc: ProfileDoc = {
          _id: user.userId,
          username: null,
          displayName: user.fullName,
          avatarPath: null,
          lastSeenAt: now,
          createdAt: now,
          updatedAt: now,
        };
        await profiles.insertOne(doc);
        profile = doc;
      }
      const avatarUrl = await signAvatarUrl(profile.avatarPath);
      return jsonResponse(
        {
          profile: {
            id: profile._id,
            username: profile.username ?? null,
            displayName: profile.displayName,
            avatarPath: profile.avatarPath ?? null,
            avatarUrl,
          },
        },
        200,
        origin,
      );
    }

    if (parsed.data.action === 'getAvatarUploadUrl') {
      const service = getServiceSupabase();
      const { error: bucketErr } = await service.storage.getBucket('avatars');
      if (bucketErr) {
        await service.storage.createBucket('avatars', {
          public: false,
          fileSizeLimit: 10 * 1024 * 1024,
        });
      }

      const targetPath = `${user.userId}/avatar.jpg`;
      const { data, error } = await service.storage
        .from('avatars')
        .createSignedUploadUrl(targetPath, { upsert: true });

      if (error || !data) {
        return jsonResponse({ error: 'Could not prepare avatar upload.' }, 500, origin);
      }

      return jsonResponse(
        { storagePath: targetPath, signedUrl: data.signedUrl },
        200,
        origin,
      );
    }

    if (parsed.data.action === 'upsert') {
      const { username, displayName, avatarPath } = parsed.data;
      if (avatarPath && !avatarPath.startsWith(`${user.userId}/`)) {
        return jsonResponse({ error: 'Invalid avatar path' }, 403, origin);
      }

      try {
        await profiles.updateOne(
          { _id: user.userId },
          {
            $set: {
              username,
              displayName,
              ...(avatarPath !== undefined ? { avatarPath } : {}),
              updatedAt: now,
              lastSeenAt: now,
            },
            $setOnInsert: {
              createdAt: now,
            },
          },
          { upsert: true },
        );
      } catch (err: unknown) {
        const code = (err as { code?: number })?.code;
        if (code === 11000) {
          return jsonResponse(
            { error: 'That username is already taken.', code: 'USERNAME_TAKEN' },
            409,
            origin,
          );
        }
        throw err;
      }

      const updated = await profiles.findOne({ _id: user.userId });
      const avatarUrl = await signAvatarUrl(updated?.avatarPath);
      return jsonResponse(
        {
          profile: {
            id: user.userId,
            username: updated?.username ?? username,
            displayName: updated?.displayName ?? displayName,
            avatarPath: updated?.avatarPath ?? null,
            avatarUrl,
          },
        },
        200,
        origin,
      );
    }

    if (parsed.data.action === 'search') {
      const cleanQuery = parsed.data.query.replace(/^@+/, '').trim();
      if (cleanQuery.length < 2) {
        return jsonResponse({ results: [] }, 200, origin);
      }

      const escaped = cleanQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');

      const blockedRows = await db
        .collection<{ ownerId: string; contactId: string; status: string }>('contacts')
        .find({
          status: 'blocked',
          $or: [{ ownerId: user.userId }, { contactId: user.userId }],
        })
        .toArray();

      const blockedIds = new Set<string>([user.userId]);
      for (const b of blockedRows) {
        blockedIds.add(b.ownerId);
        blockedIds.add(b.contactId);
      }

      const matches = await profiles
        .find({
          _id: { $nin: Array.from(blockedIds) },
          username: { $type: 'string', $ne: '' },
          $or: [{ username: regex }, { displayName: regex }],
        })
        .limit(10)
        .toArray();

      const results = await Promise.all(
        matches.map(async (p) => ({
          id: p._id,
          username: p.username ?? null,
          displayName: p.displayName,
          avatarUrl: await signAvatarUrl(p.avatarPath),
        })),
      );

      return jsonResponse({ results }, 200, origin);
    }

    // lookup
    const clean = parsed.data.username.replace(/^@+/, '');
    const found = await profiles.findOne({
      username: clean,
      _id: { $ne: user.userId },
    });
    if (!found) {
      return jsonResponse({ profile: null }, 200, origin);
    }

    const blocked = await db.collection('contacts').findOne({
      status: 'blocked',
      $or: [
        { ownerId: user.userId, contactId: found._id },
        { ownerId: found._id, contactId: user.userId },
      ],
    });
    if (blocked) {
      return jsonResponse({ profile: null }, 200, origin);
    }

    const avatarUrl = await signAvatarUrl(found.avatarPath);
    return jsonResponse(
      {
        profile: {
          id: found._id,
          username: found.username ?? null,
          displayName: found.displayName,
          avatarPath: found.avatarPath ?? null,
          avatarUrl,
        },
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
