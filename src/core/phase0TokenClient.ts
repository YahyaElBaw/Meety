import type { Phase0TokenRequest, Phase0TokenResponse } from './types';

export class TokenRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'TokenRequestError';
    this.status = status;
  }
}

export async function requestPhase0Token(
  supabaseUrl: string,
  publishableKey: string,
  payload: Phase0TokenRequest,
  fetchFn: typeof fetch = fetch,
): Promise<Phase0TokenResponse> {
  const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/phase0-token`;

  const response = await fetchFn(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: publishableKey,
      Authorization: `Bearer ${publishableKey}`,
    },
    body: JSON.stringify(payload),
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response handled below
  }

  if (!response.ok) {
    const message =
      typeof data.error === 'string' && data.error.length > 0
        ? data.error
        : `Unable to join call (status ${response.status})`;
    throw new TokenRequestError(message, response.status);
  }

  if (typeof data.token !== 'string' || data.token.length === 0) {
    throw new TokenRequestError('Server returned an invalid call token', 500);
  }

  return {
    token: data.token,
    url: typeof data.url === 'string' ? data.url : undefined,
  };
}
