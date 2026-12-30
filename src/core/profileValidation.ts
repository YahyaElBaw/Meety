const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, '');
}

export function validateUsername(raw: string): string | null {
  const normalized = normalizeUsername(raw);
  if (!normalized) {
    return 'Username is required.';
  }
  if (!USERNAME_REGEX.test(normalized)) {
    return 'Use 3 to 30 lowercase letters, numbers, or underscores.';
  }
  return null;
}

export function validateDisplayName(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return 'Display name is required.';
  }
  if (trimmed.length > 60) {
    return 'Display name must be 60 characters or fewer.';
  }
  return null;
}
