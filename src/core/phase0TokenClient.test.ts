import { describe, expect, it, vi } from 'vitest';
import {
  requestPhase0Token,
  TokenRequestError,
} from './phase0TokenClient';

describe('requestPhase0Token', () => {
  it('sends POST to phase0-token and returns token and url', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ token: 'jwt-123', url: 'wss://lk.example.com' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const result = await requestPhase0Token(
      'https://proj.supabase.co/',
      'pub-key',
      { roomName: 'room-1', identity: 'Alice', password: 'secret' },
      fetchMock,
    );

    expect(result).toEqual({
      token: 'jwt-123',
      url: 'wss://lk.example.com',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://proj.supabase.co/functions/v1/phase0-token',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          apikey: 'pub-key',
          Authorization: 'Bearer pub-key',
        }),
      }),
    );
  });

  it('throws TokenRequestError with server message on error status', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Incorrect test password' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await expect(
      requestPhase0Token(
        'https://proj.supabase.co',
        'pub-key',
        { roomName: 'room-1', identity: 'Alice', password: 'wrong' },
        fetchMock,
      ),
    ).rejects.toMatchObject({
      name: 'TokenRequestError',
      message: 'Incorrect test password',
      status: 401,
    });
  });

  it('throws TokenRequestError when token is missing in 200 response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await expect(
      requestPhase0Token(
        'https://proj.supabase.co',
        'pub-key',
        { roomName: 'room-1', identity: 'Alice', password: 'ok' },
        fetchMock,
      ),
    ).rejects.toBeInstanceOf(TokenRequestError);
  });
});
