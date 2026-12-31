export interface IcsEventInput {
  uid: string;
  title: string;
  description?: string | null;
  startsAtUtc: string;
  endsAtUtc: string;
  url: string;
}

/**
 * Converts a wall-clock date (YYYY-MM-DD) and time (HH:mm) in a given IANA
 * time zone (e.g. "Africa/Tunis") into an exact UTC ISO-8601 timestamp.
 */
export function zonedDateTimeToUtcIso(
  dateStr: string,
  timeStr: string,
  timeZone: string,
): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);

  // Start with a UTC guess matching the wall-clock numbers
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(new Date(utcGuess));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');

  const tzHour = get('hour') === 24 ? 0 : get('hour');
  const tzAsUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    tzHour,
    get('minute'),
    get('second'),
    0,
  );

  const offsetMs = tzAsUtc - utcGuess;
  return new Date(utcGuess - offsetMs).toISOString();
}

export function formatMeetingTimeForZone(
  utcIso: string,
  viewerTimeZone: string,
  locale = 'en-GB',
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: viewerTimeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(utcIso));
}

function toIcsUtcStamp(iso: string): string {
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildIcsContent(event: IcsEventInput): string {
  const nowStamp = toIcsUtcStamp(new Date().toISOString());
  const startStamp = toIcsUtcStamp(event.startsAtUtc);
  const endStamp = toIcsUtcStamp(event.endsAtUtc);
  const desc = [event.description ?? '', event.url]
    .filter(Boolean)
    .join('\n\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Meety//Meeting//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.uid}@meety`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${startStamp}`,
    `DTEND:${endStamp}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(desc)}`,
    `URL:${event.url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
