import { describe, expect, it } from 'vitest';
import {
  createOutboxMessage,
  markOutboxFailed,
  markOutboxSending,
  mergeMessagesWithOutbox,
  removeOutboxMessage,
} from './outboxQueue';
import type { ChatMessage } from './chatTypes';

describe('outboxQueue', () => {
  it('deduplicates outbox messages once confirmed by server clientId', () => {
    const outbox = [
      createOutboxMessage({
        conversationId: 'c1',
        senderId: 'u1',
        kind: 'text',
        body: 'Hello',
        clientId: 'cid-1',
        nowIso: '2026-12-30T10:00:01.000Z',
      }),
      createOutboxMessage({
        conversationId: 'c1',
        senderId: 'u1',
        kind: 'text',
        body: 'Offline msg',
        clientId: 'cid-2',
        nowIso: '2026-12-30T10:00:02.000Z',
      }),
    ];

    const server: ChatMessage[] = [
      {
        id: 'srv-1',
        conversationId: 'c1',
        senderId: 'u1',
        kind: 'text',
        body: 'Hello',
        clientId: 'cid-1',
        attachment: null,
        createdAt: '2026-12-30T10:00:01.000Z',
      },
    ];

    const merged = mergeMessagesWithOutbox(server, outbox);
    expect(merged).toHaveLength(2);
    expect(merged[0].id).toBe('srv-1');
    expect(merged[1].id).toBe('local-cid-2');
  });

  it('transitions failed -> sending -> removed cleanly', () => {
    const msg = createOutboxMessage({
      conversationId: 'c1',
      senderId: 'u1',
      kind: 'text',
      body: 'Retry me',
      clientId: 'cid-3',
    });

    const failed = markOutboxFailed([msg], 'cid-3', 'Network error');
    expect(failed[0].deliveryStatus).toBe('failed');
    expect(failed[0].errorMessage).toBe('Network error');

    const retrying = markOutboxSending(failed, 'cid-3');
    expect(retrying[0].deliveryStatus).toBe('sending');
    expect(retrying[0].errorMessage).toBeUndefined();

    const cleaned = removeOutboxMessage(retrying, 'cid-3');
    expect(cleaned).toEqual([]);
  });
});
