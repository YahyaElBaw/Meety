export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function callEdgeFunction<TResponse>(
  supabaseUrl: string,
  publishableKey: string,
  accessToken: string,
  functionName: string,
  body: Record<string, unknown>,
  fetchFn: typeof fetch = fetch,
): Promise<TResponse> {
  const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/${functionName}`;

  const response = await fetchFn(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: publishableKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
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
        : `Request failed (status ${response.status})`;
    const code = typeof data.code === 'string' ? data.code : undefined;
    throw new ApiError(message, response.status, code);
  }

  return data as TResponse;
}
