export function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;
  const configured = Deno.env.get('ALLOWED_ORIGINS');
  if (configured) {
    const allowed = configured
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    return allowed.includes(origin);
  }
  try {
    const url = new URL(origin);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      return true;
    }
    if (
      url.protocol === 'https:' &&
      (url.hostname.endsWith('.trycloudflare.com') ||
        url.hostname.endsWith('.vercel.app') ||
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

export function corsHeaders(origin: string | null): Record<string, string> {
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

export function jsonResponse(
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
