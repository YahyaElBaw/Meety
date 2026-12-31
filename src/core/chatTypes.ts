export interface ProfileSummary {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
}

export interface ContactItem extends ProfileSummary {
  status: 'accepted' | 'pending' | 'blocked';
}

export interface ContactsListResponse {
  accepted: ContactItem[];
  incoming: ContactItem[];
  outgoing: ContactItem[];
  blocked: ContactItem[];
}

export interface ConversationSummary {
  id: string;
  type: 'direct' | 'group';
  title: string | null;
  memberIds: string[];
  members: ProfileSummary[];
  lastMessageAt: string;
  lastMessagePreview: string | null;
  unreadCount: number;
}

export interface AttachmentMeta {
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  fileName: string;
  resourceType?: 'image' | 'video' | 'raw';
  version?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  kind: 'text' | 'image' | 'video' | 'file' | 'call';
  body: string | null;
  clientId: string | null;
  attachment: AttachmentMeta | null;
  createdAt: string;
}

export interface OutboxMessage extends ChatMessage {
  deliveryStatus: 'sending' | 'failed';
  errorMessage?: string;
}

export function getConversationDisplay(
  conv: ConversationSummary,
  currentUserId: string,
) {
  if (conv.type === 'group') {
    return {
      title: conv.title || 'Group',
      avatarUrl: null as string | null,
      otherId: undefined as string | undefined,
    };
  }
  const other =
    conv.members.find((m) => m.id !== currentUserId) ?? conv.members[0];
  return {
    title: other?.displayName || other?.username || 'Direct chat',
    avatarUrl: other?.avatarUrl ?? null,
    otherId: other?.id,
  };
}
