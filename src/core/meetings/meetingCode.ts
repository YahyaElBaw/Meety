const CODE_CHAR_REGEX = /^[a-z0-9]{10}$/;

/**
 * Extracts and normalizes a meeting code from a full URL, `/m/...` path,
 * or raw code with or without dashes into `abc-defg-hij` format.
 * Returns null if the input is not a valid 10-character meeting code.
 */
export function normalizeMeetingCodeInput(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (trimmed.includes('/m/')) {
    const afterM = trimmed.split('/m/').pop() ?? '';
    candidate = afterM.split(/[?#]/)[0].replace(/\/+$/, '');
  } else if (trimmed.includes('/meet/')) {
    const afterMeet = trimmed.split('/meet/').pop() ?? '';
    candidate = afterMeet.split(/[?#]/)[0].replace(/\/+$/, '');
  }

  const compact = candidate.replace(/-/g, '');
  if (!CODE_CHAR_REGEX.test(compact)) {
    return null;
  }

  return `${compact.slice(0, 3)}-${compact.slice(3, 7)}-${compact.slice(7, 10)}`;
}
