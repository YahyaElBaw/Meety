import { describe, expect, it } from 'vitest';
import { sanitizeErrorMeta } from './errorLogger';

describe('errorLogger', () => {
  it('redacts message content, passwords, and tokens from logged metadata', () => {
    const result = sanitizeErrorMeta({
      conversationId: 'conv-1',
      body: 'Private message text',
      password: 'secret-password',
      token: 'jwt-123',
      nested: {
        authorization: 'Bearer abc',
        status: 500,
      },
    });

    expect(result).toEqual({
      conversationId: 'conv-1',
      body: '[redacted]',
      password: '[redacted]',
      token: '[redacted]',
      nested: {
        authorization: '[redacted]',
        status: 500,
      },
    });
  });
});
