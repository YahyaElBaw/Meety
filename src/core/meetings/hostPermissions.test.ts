import { describe, expect, it } from 'vitest';
import {
  canIssueMeetingToken,
  canRunHostAction,
} from './hostPermissions';

describe('hostPermissions', () => {
  it('proves a participant cannot run host actions while host and cohost can', () => {
    expect(canRunHostAction('participant')).toBe(false);
    expect(canRunHostAction(null)).toBe(false);
    expect(canRunHostAction(undefined)).toBe(false);
    expect(canRunHostAction('host')).toBe(true);
    expect(canRunHostAction('cohost')).toBe(true);
  });

  it('proves a waiting guest gets no token when lobby is enabled', () => {
    const res = canIssueMeetingToken({
      meetingStatus: 'live',
      locked: false,
      lobbyEnabled: true,
      role: 'participant',
      participantStatus: 'waiting',
    });
    expect(res.allowed).toBe(false);
  });

  it('proves a removed person cannot return even if lobby is off', () => {
    const res = canIssueMeetingToken({
      meetingStatus: 'live',
      locked: false,
      lobbyEnabled: false,
      role: 'participant',
      participantStatus: 'removed',
    });
    expect(res.allowed).toBe(false);
  });
});
