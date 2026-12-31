import { describe, expect, it } from 'vitest';
import {
  buildIcsContent,
  formatMeetingTimeForZone,
  zonedDateTimeToUtcIso,
} from './scheduling';

describe('scheduling', () => {
  it('converts a meeting planned in Africa/Tunis (UTC+1) to exact UTC and formats for another time zone', () => {
    // 14:00 in Africa/Tunis (UTC+1, no DST) == 13:00 UTC
    const utcIso = zonedDateTimeToUtcIso('2026-12-31', '14:00', 'Africa/Tunis');
    expect(utcIso).toBe('2026-12-31T13:00:00.000Z');

    // In Europe/London (UTC+0 in Dec), 13:00 UTC is 13:00
    const london = formatMeetingTimeForZone(utcIso, 'Europe/London', 'en-GB');
    expect(london).toContain('13:00');

    // In Asia/Tokyo (UTC+9), 13:00 UTC is 22:00
    const tokyo = formatMeetingTimeForZone(utcIso, 'Asia/Tokyo', 'en-GB');
    expect(tokyo).toContain('22:00');
  });

  it('builds valid RFC 5545 .ics calendar content', () => {
    const ics = buildIcsContent({
      uid: 'meet-123',
      title: 'Design sync',
      description: 'Weekly review',
      startsAtUtc: '2026-12-31T13:00:00.000Z',
      endsAtUtc: '2026-12-31T14:00:00.000Z',
      url: 'https://meety.pages.dev/m/abc-defg-hij',
    });

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART:20261231T130000Z');
    expect(ics).toContain('DTEND:20261231T140000Z');
    expect(ics).toContain('SUMMARY:Design sync');
    expect(ics).toContain('END:VCALENDAR');
  });
});
