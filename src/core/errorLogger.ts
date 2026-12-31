const SENSITIVE_KEYS = new Set([
  'body',
  'message',
  'password',
  'token',
  'authorization',
  'cookie',
  'p256dh',
  'auth',
  'secret',
]);

export function sanitizeErrorMeta(
  meta: Record<string, unknown>,
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      clean[key] = '[redacted]';
    } else if (value instanceof Error) {
      clean[key] = { name: value.name, message: value.message };
    } else if (
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value)
    ) {
      clean[key] = sanitizeErrorMeta(value as Record<string, unknown>);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

export function logSafeError(
  context: string,
  error: unknown,
  meta: Record<string, unknown> = {},
): void {
  const summary =
    error instanceof Error
      ? { name: error.name, message: error.message }
      : { message: String(error) };

  console.error(`[Meety:${context}]`, {
    ...summary,
    ...sanitizeErrorMeta(meta),
  });
}
