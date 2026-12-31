import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileText, Paperclip, Phone, RotateCcw, Send, Video } from 'lucide-react';
import {
  getConversationDisplay,
  type AttachmentMeta,
  type ChatMessage,
  type ConversationSummary,
  type OutboxMessage,
} from '../../core/chatTypes';
import {
  createOutboxMessage,
  markOutboxFailed,
  markOutboxSending,
  mergeMessagesWithOutbox,
  removeOutboxMessage,
} from '../../core/outboxQueue';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Skeleton } from '../../ui/Skeleton';
import { compressImageFile } from '../auth/imageCompress';
import { getSupabaseClient, invokeAuthedApi } from '../auth/supabase';
import { useVisualViewportKeyboardOffset } from './useVisualViewportOffset';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

interface ConversationViewProps {
  conversation: ConversationSummary;
  currentUserId: string;
  currentUserName: string;
  onlineUsers: Set<string>;
  onStartCall?: (type: 'audio' | 'video') => void;
  onBack?: () => void;
}

export function ConversationView({
  conversation,
  currentUserId,
  currentUserName,
  onlineUsers,
  onStartCall,
  onBack,
}: ConversationViewProps) {
  const client = getSupabaseClient();
  const queryClient = useQueryClient();
  const info = getConversationDisplay(conversation, currentUserId);
  const isOtherOnline = Boolean(info.otherId && onlineUsers.has(info.otherId));

  const [serverMessages, setServerMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [outbox, setOutbox] = useState<OutboxMessage[]>(() => {
    try {
      const raw = window.localStorage.getItem(`meety-outbox-${conversation.id}`);
      return raw ? (JSON.parse(raw) as OutboxMessage[]) : [];
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState(() => {
    try {
      return window.localStorage.getItem(`meety-draft-${conversation.id}`) ?? '';
    } catch {
      return '';
    }
  });
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const keyboardOffset = useVisualViewportKeyboardOffset();
  const channelRef = useRef<ReturnType<NonNullable<typeof client>['channel']> | null>(
    null,
  );
  const lastTypingSentRef = useRef(0);

  // Persist draft across tab switches and offline reloads
  useEffect(() => {
    try {
      if (!draft) {
        window.localStorage.removeItem(`meety-draft-${conversation.id}`);
      } else {
        window.localStorage.setItem(`meety-draft-${conversation.id}`, draft);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [conversation.id, draft]);

  // Persist outbox across offline reloads
  useEffect(() => {
    try {
      if (outbox.length === 0) {
        window.localStorage.removeItem(`meety-outbox-${conversation.id}`);
      } else {
        window.localStorage.setItem(
          `meety-outbox-${conversation.id}`,
          JSON.stringify(outbox),
        );
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [conversation.id, outbox]);

  // Initial load of latest 30 messages + markRead
  useEffect(() => {
    let active = true;
    setLoadingInitial(true);
    setServerMessages([]);

    void invokeAuthedApi<{ messages: ChatMessage[]; hasMore: boolean }>(
      'chat-api',
      {
        action: 'listMessages',
        conversationId: conversation.id,
        limit: 30,
      },
    )
      .then((res) => {
        if (!active) return;
        setServerMessages(res.messages);
        setHasMore(res.hasMore);
        setLoadingInitial(false);
        void invokeAuthedApi('chat-api', {
          action: 'markRead',
          conversationId: conversation.id,
        }).then(() => {
          void queryClient.invalidateQueries({ queryKey: ['conversations'] });
        });
      })
      .catch(() => {
        if (active) setLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, [conversation.id, queryClient]);

  // Subscribe to Realtime broadcast for live messages and typing
  useEffect(() => {
    if (!client) return;
    const channel = client.channel(`chat:${conversation.id}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    channel
      .on('broadcast', { event: 'new_message' }, ({ payload }) => {
        const incoming = payload as ChatMessage;
        setTypingUsers((prev) => {
          if (!(incoming.senderId in prev)) return prev;
          const next = { ...prev };
          delete next[incoming.senderId];
          return next;
        });
        setServerMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });
        void invokeAuthedApi('chat-api', {
          action: 'markRead',
          conversationId: conversation.id,
        });
        void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        const { userId, name } = payload as { userId: string; name: string };
        setTypingUsers((prev) => ({ ...prev, [userId]: name }));
        window.setTimeout(() => {
          setTypingUsers((prev) => {
            const next = { ...prev };
            delete next[userId];
            return next;
          });
        }, 3000);
      })
      .subscribe();

    const onInboxMessage = (e: Event) => {
      const incoming = (e as CustomEvent<ChatMessage>).detail;
      if (!incoming || incoming.conversationId !== conversation.id) return;
      setServerMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev;
        return [...prev, incoming];
      });
      void invokeAuthedApi('chat-api', {
        action: 'markRead',
        conversationId: conversation.id,
      });
    };
    window.addEventListener('meety:new-message', onInboxMessage);

    return () => {
      window.removeEventListener('meety:new-message', onInboxMessage);
      channelRef.current = null;
      void client.removeChannel(channel);
    };
  }, [client, conversation.id, queryClient]);

  const sendOutboxItem = useCallback(
    async (item: OutboxMessage) => {
      if (!item.clientId) return;
      setOutbox((prev) => markOutboxSending(prev, item.clientId!));

      try {
        const res = await invokeAuthedApi<{ message: ChatMessage }>('chat-api', {
          action: 'sendMessage',
          conversationId: item.conversationId,
          kind: item.kind,
          body: item.body,
          clientId: item.clientId,
          attachment: item.attachment,
        });

        setServerMessages((prev) => {
          if (prev.some((m) => m.id === res.message.id)) return prev;
          return [...prev, res.message];
        });
        setOutbox((prev) => removeOutboxMessage(prev, item.clientId!));
        void queryClient.invalidateQueries({ queryKey: ['conversations'] });

        if (channelRef.current) {
          void channelRef.current.send({
            type: 'broadcast',
            event: 'new_message',
            payload: res.message,
          });
        }

        if (client) {
          for (const member of conversation.members) {
            if (member.id === currentUserId) continue;
            const inbox = client.channel(`user-inbox:${member.id}`);
            void inbox
              .httpSend('new_message', res.message)
              .finally(() => void client.removeChannel(inbox));
          }
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : strings.chat.failedToSend;
        setOutbox((prev) => markOutboxFailed(prev, item.clientId!, msg));
      }
    },
    [client, conversation.members, currentUserId, queryClient],
  );

  // Auto-retry failed outbox items when returning online
  useEffect(() => {
    const handleOnline = () => {
      for (const item of outbox) {
        if (item.deliveryStatus === 'failed') {
          void sendOutboxItem(item);
        }
      }
    };
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
    };
  }, [outbox, sendOutboxItem]);

  const mergedMessages = useMemo(
    () => mergeMessagesWithOutbox(serverMessages, outbox),
    [serverMessages, outbox],
  );

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mergedMessages.length]);

  // Fetch signed URLs for attachments
  useEffect(() => {
    const missingAttachments = serverMessages
      .map((m) => m.attachment)
      .filter(
        (a): a is AttachmentMeta =>
          Boolean(a && a.storagePath && !signedUrls[a.storagePath]),
      );

    if (missingAttachments.length === 0) return;

    for (const att of missingAttachments) {
      void invokeAuthedApi<{ signedUrl: string }>('chat-api', {
        action: 'getDownloadUrl',
        conversationId: conversation.id,
        storagePath: att.storagePath,
        resourceType: att.resourceType,
        version: att.version,
      })
        .then((res) => {
          setSignedUrls((prev) => ({
            ...prev,
            [att.storagePath]: res.signedUrl,
          }));
        })
        .catch(() => {});
    }
  }, [conversation.id, serverMessages, signedUrls]);

  const handleLoadOlder = async () => {
    const oldest = serverMessages[0];
    if (!oldest || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await invokeAuthedApi<{
        messages: ChatMessage[];
        hasMore: boolean;
      }>('chat-api', {
        action: 'listMessages',
        conversationId: conversation.id,
        before: oldest.createdAt,
        limit: 30,
      });
      setServerMessages((prev) => [...res.messages, ...prev]);
      setHasMore(res.hasMore);
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    const now = Date.now();
    if (channelRef.current && now - lastTypingSentRef.current > 2000) {
      lastTypingSentRef.current = now;
      void channelRef.current.send({
        type: 'broadcast',
        event: 'typing',
        payload: { userId: currentUserId, name: currentUserName },
      });
    }
  };

  const handleSendText = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');

    const item = createOutboxMessage({
      conversationId: conversation.id,
      senderId: currentUserId,
      kind: 'text',
      body: text,
      clientId: crypto.randomUUID(),
    });
    setOutbox((prev) => [...prev, item]);
    void sendOutboxItem(item);
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);

    if (file.size > MAX_FILE_BYTES) {
      setUploadError(strings.chat.fileTooLarge);
      return;
    }

    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    let uploadBlob: Blob = file;
    let mimeType = file.type || 'application/octet-stream';

    if (isImage) {
      uploadBlob = await compressImageFile(file, 1600);
      mimeType = 'image/jpeg';
    }

    if (uploadBlob.size > MAX_FILE_BYTES) {
      setUploadError(strings.chat.fileTooLarge);
      return;
    }

    try {
      const prep = await invokeAuthedApi<{
        provider?: 'cloudinary' | 'supabase';
        uploadUrl?: string;
        fields?: Record<string, string>;
        storagePath?: string;
        signedUrl?: string;
      }>('chat-api', {
        action: 'getUploadUrl',
        conversationId: conversation.id,
        fileName: file.name,
        mimeType,
        sizeBytes: uploadBlob.size,
      });

      let attachment: AttachmentMeta;

      if (prep.provider === 'cloudinary' && prep.uploadUrl && prep.fields) {
        const form = new FormData();
        for (const [k, v] of Object.entries(prep.fields)) {
          form.append(k, v);
        }
        form.append('file', uploadBlob, file.name);

        const uploadRes = await fetch(prep.uploadUrl, {
          method: 'POST',
          body: form,
        });
        if (!uploadRes.ok) {
          throw new Error('Cloudinary upload failed');
        }
        const uploaded = (await uploadRes.json()) as {
          public_id: string;
          resource_type: 'image' | 'video' | 'raw';
          version: number;
        };
        attachment = {
          storagePath: uploaded.public_id,
          mimeType,
          sizeBytes: uploadBlob.size,
          fileName: file.name,
          resourceType: uploaded.resource_type,
          version: String(uploaded.version),
        };
      } else if (prep.signedUrl && prep.storagePath) {
        const uploadRes = await fetch(prep.signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': mimeType },
          body: uploadBlob,
        });
        if (!uploadRes.ok) {
          throw new Error('Upload failed');
        }
        attachment = {
          storagePath: prep.storagePath,
          mimeType,
          sizeBytes: uploadBlob.size,
          fileName: file.name,
        };
      } else {
        throw new Error('Invalid upload response');
      }

      const item = createOutboxMessage({
        conversationId: conversation.id,
        senderId: currentUserId,
        kind: isImage ? 'image' : isVideo ? 'video' : 'file',
        body: null,
        clientId: crypto.randomUUID(),
        attachment,
      });
      setOutbox((prev) => [...prev, item]);
      void sendOutboxItem(item);
    } catch {
      setUploadError('Could not upload file. Please try again.');
    }
  };

  const typingNames = Object.values(typingUsers);
  const typingLabel =
    typingNames.length === 1
      ? strings.chat.typingOne(typingNames[0])
      : typingNames.length > 1
        ? strings.chat.typingMany
        : null;

  return (
    <div className="flex h-full w-full flex-col">
      {/* Header */}
      <header className="flex items-center gap-3 bg-[var(--color-surface)] px-4 py-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label={strings.common.back}
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[var(--color-surface-subtle)] lg:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        ) : null}
        <Avatar
          src={info.avatarUrl}
          name={info.title}
          online={isOtherOnline}
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[17px] font-semibold">{info.title}</h2>
          <p className="truncate text-[13px] text-[var(--color-text-muted)]">
            {typingLabel ?? (isOtherOnline ? strings.chat.online : '')}
          </p>
        </div>
        {onStartCall ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onStartCall('audio')}
              aria-label={strings.calls.audioCallLabel}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-surface-subtle)] text-[var(--color-cobalt)] hover:opacity-90"
            >
              <Phone className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => onStartCall('video')}
              aria-label={strings.calls.videoCallLabel}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-surface-subtle)] text-[var(--color-cobalt)] hover:opacity-90"
            >
              <Video className="h-5 w-5" />
            </button>
          </div>
        ) : null}
      </header>

      {/* Messages */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
        {hasMore ? (
          <div className="flex justify-center pb-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleLoadOlder}
              disabled={loadingOlder}
            >
              {strings.chat.loadOlder}
            </Button>
          </div>
        ) : null}

        {loadingInitial ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-56" />
            <Skeleton className="ms-auto h-12 w-64" />
            <Skeleton className="h-12 w-48" />
          </div>
        ) : (
          mergedMessages.map((msg) => {
            const isOwn = msg.senderId === currentUserId;
            const outboxItem =
              'deliveryStatus' in msg ? (msg as OutboxMessage) : null;
            const attachmentUrl = msg.attachment?.storagePath
              ? signedUrls[msg.attachment.storagePath]
              : undefined;

            if (msg.kind === 'call') {
              return (
                <div
                  key={msg.id}
                  className="mx-auto my-1 inline-flex items-center gap-2 rounded-full bg-[var(--color-surface)] px-3.5 py-1.5 text-[13px] text-[var(--color-text-muted)]"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{msg.body}</span>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`flex max-w-[78%] flex-col gap-1 ${
                  isOwn ? 'ms-auto items-end' : 'me-auto items-start'
                }`}
              >
                <div
                  className={`rounded-[18px] px-4 py-2.5 text-[15px] ${
                    isOwn
                      ? 'bg-[var(--color-cobalt)] text-white'
                      : 'bg-[var(--color-surface)] text-[var(--color-text)]'
                  }`}
                >
                  {msg.kind === 'image' && msg.attachment ? (
                    attachmentUrl ? (
                      <img
                        src={attachmentUrl}
                        alt={msg.attachment.fileName}
                        className="max-h-72 rounded-[12px] object-contain"
                      />
                    ) : (
                      <Skeleton className="h-40 w-48" />
                    )
                  ) : null}

                  {msg.kind === 'video' && msg.attachment ? (
                    attachmentUrl ? (
                      <video
                        src={attachmentUrl}
                        controls
                        playsInline
                        className="max-h-72 rounded-[12px]"
                      />
                    ) : (
                      <Skeleton className="h-40 w-48" />
                    )
                  ) : null}

                  {msg.kind === 'file' && msg.attachment ? (
                    <a
                      href={attachmentUrl ?? '#'}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 underline"
                    >
                      <FileText className="h-4 w-4 shrink-0" />
                      <span className="truncate">{msg.attachment.fileName}</span>
                    </a>
                  ) : null}

                  {msg.body ? <p className="whitespace-pre-wrap">{msg.body}</p> : null}
                </div>

                {outboxItem?.deliveryStatus === 'sending' ? (
                  <span className="text-[12px] text-[var(--color-text-muted)]">
                    {strings.chat.sending}
                  </span>
                ) : null}

                {outboxItem?.deliveryStatus === 'failed' ? (
                  <button
                    type="button"
                    onClick={() => void sendOutboxItem(outboxItem)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--color-red)] hover:underline"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>
                      {strings.chat.failedToSend} · {strings.chat.retry}
                    </span>
                  </button>
                ) : null}
              </div>
            );
          })
        )}
        {typingLabel ? (
          <div
            aria-live="polite"
            className="me-auto inline-flex items-center gap-2 rounded-[18px] bg-[var(--color-surface)] px-4 py-2.5 text-[14px] text-[var(--color-text-muted)]"
          >
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--color-text-muted)] [animation-delay:-0.24s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--color-text-muted)] [animation-delay:-0.12s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--color-text-muted)]" />
            </span>
            <span>{typingLabel}</span>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <footer
        className="shrink-0 bg-[var(--color-surface)] p-3 transition-[padding] duration-150 ease-out"
        style={{
          paddingBottom:
            keyboardOffset > 0
              ? `${keyboardOffset + 12}px`
              : 'max(12px, env(safe-area-inset-bottom))',
        }}
      >
        {uploadError ? (
          <p role="alert" className="mb-2 text-[13px] text-[var(--color-red)]">
            {uploadError}
          </p>
        ) : null}
        <form onSubmit={handleSendText} className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileSelected}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label={strings.chat.attachFile}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-subtle)] text-[var(--color-text)] hover:opacity-90"
          >
            <Paperclip className="h-5 w-5" />
          </button>

          <input
            type="text"
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            placeholder={strings.chat.messagePlaceholder}
            className="min-h-[44px] min-w-0 flex-1 rounded-full bg-[var(--color-surface-subtle)] px-4 py-2 text-[16px] text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus-visible:outline-2 focus-visible:outline-[var(--color-cobalt)]"
          />

          <Button
            type="submit"
            aria-label={strings.chat.send}
            disabled={!draft.trim()}
            className="h-11 w-11 shrink-0 rounded-full p-0"
          >
            <Send className="h-5 w-5" />
          </Button>
        </form>
      </footer>
    </div>
  );
}
