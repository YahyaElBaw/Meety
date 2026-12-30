import { AuthError, getServiceSupabase, requireUser } from '../_shared/auth.ts';
import type { CallDoc } from '../_shared/callHelpers.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';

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
    const db = await getMongoDb();

    const docs = await db
      .collection<CallDoc>('calls')
      .find({ 'participants.userId': user.userId })
      .sort({ createdAt: -1 })
      .limit(40)
      .toArray();

    const peerIds = new Set<string>();
    for (const c of docs) {
      for (const p of c.participants) {
        if (p.userId !== user.userId) peerIds.add(p.userId);
      }
    }

    const profiles = await db
      .collection<{ _id: string; displayName: string; avatarPath?: string | null }>('profiles')
      .find({ _id: { $in: Array.from(peerIds) } })
      .toArray();

    const service = getServiceSupabase();
    const profileMap = new Map<
      string,
      { id: string; displayName: string; avatarUrl: string | null }
    >();

    await Promise.all(
      profiles.map(async (p) => {
        let avatarUrl: string | null = null;
        if (p.avatarPath) {
          const { data } = await service.storage
            .from('avatars')
            .createSignedUrl(p.avatarPath, 3600);
          avatarUrl = data?.signedUrl ?? null;
        }
        profileMap.set(p._id, {
          id: p._id,
          displayName: p.displayName,
          avatarUrl,
        });
      }),
    );

    const history = docs.map((c) => {
      const peer = c.participants.find((p) => p.userId !== user.userId);
      const peerProfile = peer ? profileMap.get(peer.userId) : undefined;
      return {
        id: c._id,
        conversationId: c.conversationId,
        type: c.type,
        status: c.status,
        startedBy: c.startedBy,
        createdAt: c.createdAt,
        answeredAt: c.answeredAt ?? null,
        endedAt: c.endedAt ?? null,
        peer: peerProfile ?? {
          id: peer?.userId ?? '',
          displayName: 'Call',
          avatarUrl: null,
        },
      };
    });

    return jsonResponse({ calls: history }, 200, origin);
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, err.status, origin);
    }
    return jsonResponse({ error: 'Internal server error' }, 500, origin);
  }
});
