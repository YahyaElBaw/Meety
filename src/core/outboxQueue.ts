import type {
  AttachmentMeta,
  ChatMessage,
  OutboxMessage,
} from './chatTypes';

export function createOutboxMessage(params: {
  conversationId: string;
  senderId: string;
  kind: 'text' | 'image' | 'video' | 'file';
  body: string | null;
  clientId: string;
  attachment?: AttachmentMeta | null;
  nowIso?: string;
}): OutboxMessage {
  return {
    id: `local-${params.clientId}`,
    conversationId: params.conversationId,
    senderId: params.senderId,
    kind: params.kind,
    body: params.body,
    clientId: params.clientId,
    attachment: params.attachment ?? null,
    createdAt: params.nowIso ?? new Date().toISOString(),
    deliveryStatus: 'sending',
  };
}

export function markOutboxFailed(
  queue: OutboxMessage[],
  clientId: string,
  errorMessage: string,
): OutboxMessage[] {
  return queue.map((item) =>
    item.clientId === clientId
      ? { ...item, deliveryStatus: 'failed', errorMessage }
      : item,
  );
}

export function markOutboxSending(
  queue: OutboxMessage[],
  clientId: string,
): OutboxMessage[] {
  return queue.map((item) =>
    item.clientId === clientId
      ? { ...item, deliveryStatus: 'sending', errorMessage: undefined }
      : item,
  );
}

export function removeOutboxMessage(
  queue: OutboxMessage[],
  clientId: string,
): OutboxMessage[] {
  return queue.filter((item) => item.clientId !== clientId);
}

export function mergeMessagesWithOutbox(
  serverMessages: ChatMessage[],
  outboxMessages: OutboxMessage[],
): Array<ChatMessage | OutboxMessage> {
  const seenIds = new Set<string>();
  const seenClientIds = new Set<string>();
  const result: Array<ChatMessage | OutboxMessage> = [];

  for (const msg of serverMessages) {
    if (seenIds.has(msg.id)) continue;
    seenIds.add(msg.id);
    if (msg.clientId) seenClientIds.add(msg.clientId);
    result.push(msg);
  }

  for (const pending of outboxMessages) {
    if (pending.clientId && seenClientIds.has(pending.clientId)) {
      continue;
    }
    result.push(pending);
  }

  result.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return result;
}
