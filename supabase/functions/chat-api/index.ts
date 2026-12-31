import { z } from 'npm:zod@3';
import { AuthError, getServiceSupabase, requireUser } from '../_shared/auth.ts';
import { broadcastToTopic, broadcastToUser } from '../_shared/callHelpers.ts';
import { corsHeaders, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { getMongoDb } from '../_shared/mongo.ts';
import { sendWebPushToUser } from '../_shared/push.ts';

interface ConversationDoc {
  _id: string;
  type: 'direct' | 'group';
  title?: string | null;
  directPairKey?: string;
  memberIds: string[];
  ownerIds: string[];
  lastReadAt: Record<string, string>;
  lastMessageAt: string;
  lastMessagePreview?: string | null;
  createdBy: string;
  createdAt: string;
}

interface MessageDoc {
  _id: string;
  conversationId: string;
  senderId: string;
  kind: 'text' | 'image' | 'video' | 'file' | 'call';
  body?: string | null;
  replyTo?: string | null;
  clientId?: string | null;
    attachment?: {
    storagePath: string;
    mimeType: string;
    sizeBytes: number;
    fileName: string;
    resourceType?: 'image' | 'video' | 'raw';
    version?: string;
  } | null;
  createdAt: string;
  editedAt?: string | null;
  deletedAt?: string | null;
}

interface ProfileDoc {
  _id: string;
  username?: string | null;
  displayName: string;
  avatarPath?: string | null;
}

async function sha1Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-1', bytes);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}

async function sha1Base64Url8(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-1', bytes);
  const base64 = btoa(String.fromCharCode(...new Uint8Array(digest)));
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 8);
}

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const ActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('listConversations') }),
  z.object({
    action: z.literal('createDirect'),
    otherUserId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('createGroup'),
    title: z.string().trim().min(1).max(80),
    memberIds: z.array(z.string().uuid()).min(1).max(50),
  }),
  z.object({
    action: z.literal('listMessages'),
    conversationId: z.string().uuid(),
    before: z.string().optional(),
    limit: z.number().int().min(1).max(50).optional(),
  }),
  z.object({
    action: z.literal('sendMessage'),
    conversationId: z.string().uuid(),
    kind: z.enum(['text', 'image', 'video', 'file']),
    body: z.string().max(4000).nullable().optional(),
    clientId: z.string().min(1).max(128),
    attachment: z
      .object({
        storagePath: z.string().min(1),
        mimeType: z.string().min(1),
        sizeBytes: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
        fileName: z.string().min(1).max(200),
        resourceType: z.enum(['image', 'video', 'raw']).optional(),
        version: z.string().optional(),
      })
      .nullable()
      .optional(),
  }),
  z.object({
    action: z.literal('markRead'),
    conversationId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('getUploadUrl'),
    conversationId: z.string().uuid(),
    fileName: z.string().min(1).max(200),
    mimeType: z.string().min(1).max(120),
    sizeBytes: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
  }),
  z.object({
    action: z.literal('getDownloadUrl'),
    conversationId: z.string().uuid(),
    storagePath: z.string().min(1),
    resourceType: z.enum(['image', 'video', 'raw']).optional(),
    version: z.string().optional(),
  }),
]);

async function isBlockedInDirect(
  db: Awaited<ReturnType<typeof getMongoDb>>,
  conv: ConversationDoc,
  userId: string,
): Promise<boolean> {
  if (conv.type !== 'direct') return false;
  const otherId = conv.memberIds.find((id) => id !== userId);
  if (!otherId) return false;
  const block = await db.collection('contacts').findOne({
    status: 'blocked',
    $or: [
      { ownerId: userId, contactId: otherId },
      { ownerId: otherId, contactId: userId },
    ],
  });
  return Boolean(block);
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
    const conversations = db.collection<ConversationDoc>('conversations');
    const messages = db.collection<MessageDoc>('messages');
    const profiles = db.collection<ProfileDoc>('profiles');
    const service = getServiceSupabase();
    const now = new Date().toISOString();

    if (parsed.data.action === 'listConversations') {
      const convs = await conversations
        .find({ memberIds: user.userId })
        .sort({ lastMessageAt: -1 })
        .limit(50)
        .toArray();

      const memberIdSet = new Set<string>();
      for (const c of convs) {
        for (const id of c.memberIds) memberIdSet.add(id);
      }

      const memberProfiles = await profiles
        .find({ _id: { $in: Array.from(memberIdSet) } })
        .toArray();

      const profileMap = new Map<string, Record<string, unknown>>();
      await Promise.all(
        memberProfiles.map(async (p) => {
          let avatarUrl: string | null = null;
          if (p.avatarPath) {
            const { data } = await service.storage
              .from('avatars')
              .createSignedUrl(p.avatarPath, 3600);
            avatarUrl = data?.signedUrl ?? null;
          }
          profileMap.set(p._id, {
            id: p._id,
            username: p.username ?? null,
            displayName: p.displayName,
            avatarUrl,
          });
        }),
      );

      const enriched = await Promise.all(
        convs.map(async (c) => {
          const lastRead = c.lastReadAt?.[user.userId] ?? '1970-01-01T00:00:00.000Z';
          const unreadCount = await messages.countDocuments({
            conversationId: c._id,
            senderId: { $ne: user.userId },
            createdAt: { $gt: lastRead },
          });

          return {
            id: c._id,
            type: c.type,
            title: c.title ?? null,
            memberIds: c.memberIds,
            members: c.memberIds
              .map((id) => profileMap.get(id))
              .filter(Boolean),
            lastMessageAt: c.lastMessageAt,
            lastMessagePreview: c.lastMessagePreview ?? null,
            unreadCount,
          };
        }),
      );

      return jsonResponse({ conversations: enriched }, 200, origin);
    }

    if (parsed.data.action === 'createDirect') {
      const { otherUserId } = parsed.data;
      if (otherUserId === user.userId) {
        return jsonResponse({ error: 'Cannot message yourself.' }, 400, origin);
      }
      const blocked = await db.collection('contacts').findOne({
        status: 'blocked',
        $or: [
          { ownerId: user.userId, contactId: otherUserId },
          { ownerId: otherUserId, contactId: user.userId },
        ],
      });
      if (blocked) {
        return jsonResponse({ error: 'User is blocked.' }, 403, origin);
      }

      const pairKey = [user.userId, otherUserId].sort().join(':');
      const existing = await conversations.findOne({ directPairKey: pairKey });
      if (existing) {
        return jsonResponse({ conversationId: existing._id }, 200, origin);
      }

      const id = crypto.randomUUID();
      await conversations.insertOne({
        _id: id,
        type: 'direct',
        title: null,
        directPairKey: pairKey,
        memberIds: [user.userId, otherUserId],
        ownerIds: [user.userId, otherUserId],
        lastReadAt: { [user.userId]: now, [otherUserId]: now },
        lastMessageAt: now,
        lastMessagePreview: null,
        createdBy: user.userId,
        createdAt: now,
      });

      return jsonResponse({ conversationId: id }, 200, origin);
    }

    if (parsed.data.action === 'createGroup') {
      const uniqueMembers = Array.from(
        new Set([user.userId, ...parsed.data.memberIds]),
      );
      const id = crypto.randomUUID();
      const lastReadAt: Record<string, string> = {};
      for (const m of uniqueMembers) lastReadAt[m] = now;

      await conversations.insertOne({
        _id: id,
        type: 'group',
        title: parsed.data.title,
        memberIds: uniqueMembers,
        ownerIds: [user.userId],
        lastReadAt,
        lastMessageAt: now,
        lastMessagePreview: null,
        createdBy: user.userId,
        createdAt: now,
      });

      return jsonResponse({ conversationId: id }, 200, origin);
    }

    // All remaining actions require conversation membership
    const conv = await conversations.findOne({
      _id: parsed.data.conversationId,
      memberIds: user.userId,
    });
    if (!conv) {
      return jsonResponse({ error: 'Conversation not found.' }, 404, origin);
    }

    if (parsed.data.action === 'listMessages') {
      const limit = parsed.data.limit ?? 30;
      const query: Record<string, unknown> = { conversationId: conv._id };
      if (parsed.data.before) {
        query.createdAt = { $lt: parsed.data.before };
      }

      const docs = await messages
        .find(query)
        .sort({ createdAt: -1 })
        .limit(limit + 1)
        .toArray();

      const hasMore = docs.length > limit;
      const page = hasMore ? docs.slice(0, limit) : docs;
      page.reverse();

      return jsonResponse(
        {
          messages: page.map((m) => ({
            id: m._id,
            conversationId: m.conversationId,
            senderId: m.senderId,
            kind: m.kind,
            body: m.body ?? null,
            clientId: m.clientId ?? null,
            attachment: m.attachment ?? null,
            createdAt: m.createdAt,
          })),
          hasMore,
        },
        200,
        origin,
      );
    }

    if (parsed.data.action === 'sendMessage') {
      if (await isBlockedInDirect(db, conv, user.userId)) {
        return jsonResponse({ error: 'Cannot message a blocked user.' }, 403, origin);
      }

      const { kind, body: textBody, clientId, attachment } = parsed.data;
      if (kind === 'text' && (!textBody || !textBody.trim())) {
        return jsonResponse({ error: 'Message text is empty.' }, 400, origin);
      }
      if (
        attachment &&
        !attachment.storagePath.startsWith(`${conv._id}/`) &&
        !attachment.storagePath.startsWith(`Meety/${conv._id}/`)
      ) {
        return jsonResponse({ error: 'Invalid attachment path.' }, 403, origin);
      }

      // Deduplicate by (conversationId, senderId, clientId)
      const existingMsg = await messages.findOne({
        conversationId: conv._id,
        senderId: user.userId,
        clientId,
      });

      if (existingMsg) {
        return jsonResponse(
          {
            message: {
              id: existingMsg._id,
              conversationId: existingMsg.conversationId,
              senderId: existingMsg.senderId,
              kind: existingMsg.kind,
              body: existingMsg.body ?? null,
              clientId: existingMsg.clientId ?? null,
              attachment: existingMsg.attachment ?? null,
              createdAt: existingMsg.createdAt,
            },
          },
          200,
          origin,
        );
      }

      const id = crypto.randomUUID();
      const doc: MessageDoc = {
        _id: id,
        conversationId: conv._id,
        senderId: user.userId,
        kind,
        body: textBody?.trim() ?? null,
        clientId,
        attachment: attachment ?? null,
        createdAt: now,
      };
      await messages.insertOne(doc);

      const preview =
        kind === 'text'
          ? (doc.body ?? '').slice(0, 80)
          : kind === 'image'
            ? 'Sent an image'
            : kind === 'video'
              ? 'Sent a video'
              : `Sent ${attachment?.fileName ?? 'a file'}`;

      await conversations.updateOne(
        { _id: conv._id },
        {
          $set: {
            lastMessageAt: now,
            lastMessagePreview: preview,
            [`lastReadAt.${user.userId}`]: now,
          },
        },
      );

      const senderProfile = await profiles.findOne({ _id: user.userId });
      const senderName = senderProfile?.displayName || user.fullName || 'New message';
      const recipients = conv.memberIds.filter((id) => id !== user.userId);
      const messagePayload = {
        id: doc._id,
        conversationId: doc.conversationId,
        senderId: doc.senderId,
        kind: doc.kind,
        body: doc.body ?? null,
        clientId: doc.clientId ?? null,
        attachment: doc.attachment ?? null,
        createdAt: doc.createdAt,
      };

      await Promise.all([
        broadcastToTopic(`chat:${conv._id}`, 'new_message', messagePayload),
        ...recipients.map(async (recipientId) => {
          await broadcastToUser(recipientId, 'chat_notify', {
            conversationId: conv._id,
            senderId: user.userId,
            senderName,
            preview,
          });
          await sendWebPushToUser(db, recipientId, {
            title: senderName,
            body: preview,
            url: `/?chat=${conv._id}`,
            tag: `chat-${conv._id}`,
          });
        }),
      ]);

      return jsonResponse(
        {
          message: {
            id: doc._id,
            conversationId: doc.conversationId,
            senderId: doc.senderId,
            kind: doc.kind,
            body: doc.body ?? null,
            clientId: doc.clientId ?? null,
            attachment: doc.attachment ?? null,
            createdAt: doc.createdAt,
          },
        },
        200,
        origin,
      );
    }

    if (parsed.data.action === 'markRead') {
      await conversations.updateOne(
        { _id: conv._id },
        { $set: { [`lastReadAt.${user.userId}`]: now } },
      );
      return jsonResponse({ ok: true }, 200, origin);
    }

    if (parsed.data.action === 'getUploadUrl') {
      if (await isBlockedInDirect(db, conv, user.userId)) {
        return jsonResponse({ error: 'Cannot send files to a blocked user.' }, 403, origin);
      }

      const cloudName = Deno.env.get('CLOUDINARY_CLOUD_NAME');
      const cloudKey = Deno.env.get('CLOUDINARY_API_KEY');
      const cloudSecret = Deno.env.get('CLOUDINARY_API_SECRET');

      if (cloudName && cloudKey && cloudSecret) {
        const folder = `Meety/${conv._id}`;
        const timestamp = Math.floor(Date.now() / 1000).toString();
        const toSign = `folder=${folder}&timestamp=${timestamp}&type=authenticated${cloudSecret}`;
        const signature = await sha1Hex(toSign);

        return jsonResponse(
          {
            provider: 'cloudinary',
            uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
            fields: {
              api_key: cloudKey,
              timestamp,
              signature,
              folder,
              type: 'authenticated',
            },
          },
          200,
          origin,
        );
      }

      const safeName = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${conv._id}/${crypto.randomUUID()}-${safeName}`;
      const { data, error } = await service.storage
        .from('chat-attachments')
        .createSignedUploadUrl(storagePath);

      if (error || !data) {
        return jsonResponse({ error: 'Could not prepare file upload.' }, 500, origin);
      }

      return jsonResponse(
        {
          provider: 'supabase',
          storagePath,
          signedUrl: data.signedUrl,
          token: data.token,
        },
        200,
        origin,
      );
    }

    // getDownloadUrl
    if (parsed.data.storagePath.startsWith(`Meety/${conv._id}/`)) {
      const cloudName = Deno.env.get('CLOUDINARY_CLOUD_NAME');
      const cloudSecret = Deno.env.get('CLOUDINARY_API_SECRET');
      if (!cloudName || !cloudSecret) {
        return jsonResponse({ error: 'Cloudinary is not configured.' }, 500, origin);
      }
      const resourceType = parsed.data.resourceType ?? 'image';
      const sig = await sha1Base64Url8(`${parsed.data.storagePath}${cloudSecret}`);
      const versionPart = parsed.data.version ? `v${parsed.data.version}/` : '';
      const signedUrl = `https://res.cloudinary.com/${cloudName}/${resourceType}/authenticated/s--${sig}--/${versionPart}${parsed.data.storagePath}`;
      return jsonResponse({ signedUrl }, 200, origin);
    }

    if (!parsed.data.storagePath.startsWith(`${conv._id}/`)) {
      return jsonResponse({ error: 'Invalid file path.' }, 403, origin);
    }
    const { data, error } = await service.storage
      .from('chat-attachments')
      .createSignedUrl(parsed.data.storagePath, 3600);

    if (error || !data?.signedUrl) {
      return jsonResponse({ error: 'File not available.' }, 404, origin);
    }

    return jsonResponse({ signedUrl: data.signedUrl }, 200, origin);
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, err.status, origin);
    }
    return jsonResponse({ error: 'Internal server error' }, 500, origin);
  }
});
