// Temporary Phase 0 LiveKit token endpoint.
// Protected by PHASE0_TEST_PASSWORD in Supabase Edge Function secrets.
// Remove this function in Phase 3 when authenticated call flows replace it.

import { AccessToken } from 'npm:livekit-server-sdk@2';
import { z } from 'npm:zod@3';

const RequestSchema = z.object({
  roomName: z
    .string()
    .trim()
    .min(1, 'Room name is required')
    .max(64, 'Room name must be 64 characters or fewer')
    .regex(
      /^[a-zA-Z0-9_-]+$/,
      'Room name may only contain letters, numbers, hyphens, and underscores',
    ),
  identity: z
    .string()
    .trim()
    .min(1, 'Your name is required')
    .max(64, 'Your name must be 64 characters or fewer'),
  password: z.string().min(1, 'Test password is required'),
});

function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;
  const configured = Deno.env.get('ALLOWED_ORIGINS');
  if (configured) {
    const allowed = configured
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    return allowed.includes(origin);
  }
  // Phase 0 default before custom domain is configured:
  // allow local dev, Cloudflare quick tunnels, and Cloudflare Pages previews.
  try {
    const url = new URL(origin);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      return true;
    }
    if (
      url.protocol === 'https:' &&
      (url.hostname.endsWith('.trycloudflare.com') ||
        url.hostname.endsWith('.pages.dev') ||
        url.hostname.endsWith('.workers.dev'))
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
  if (origin && isOriginAllowed(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i += 1) {
    const aByte = i < aBytes.length ? aBytes[i] : 0;
    const bByte = i < bBytes.length ? bBytes[i] : 0;
    diff |= aByte ^ bByte;
  }
  return diff === 0;
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  origin: string | null,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(origin),
    },
  });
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

  const expectedPassword = Deno.env.get('PHASE0_TEST_PASSWORD');
  const apiKey = Deno.env.get('LIVEKIT_API_KEY');
  const apiSecret = Deno.env.get('LIVEKIT_API_SECRET');
  const livekitUrl = Deno.env.get('LIVEKIT_URL');

  if (!expectedPassword || !apiKey || !apiSecret) {
    return jsonResponse(
      { error: 'Server secrets are not configured' },
      500,
      origin,
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400, origin);
  }

  const parsed = RequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(
      {
        error: parsed.error.issues[0]?.message ?? 'Invalid request',
      },
      400,
      origin,
    );
  }

  const { roomName, identity, password } = parsed.data;
  if (!timingSafeEqual(password, expectedPassword)) {
    return jsonResponse({ error: 'Incorrect test password' }, 401, origin);
  }

  const token = new AccessToken(apiKey, apiSecret, {
    identity,
    name: identity,
    ttl: '10m',
  });

  token.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  const jwt = await token.toJwt();

  return jsonResponse(
    {
      token: jwt,
      ...(livekitUrl ? { url: livekitUrl } : {}),
    },
    200,
    origin,
  );
});
