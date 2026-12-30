import { useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Users, X } from 'lucide-react';
import {
  getConversationDisplay,
  type ContactsListResponse,
  type ConversationSummary,
} from '../../core/chatTypes';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { Input } from '../../ui/Input';
import { Skeleton } from '../../ui/Skeleton';
import { invokeAuthedApi } from '../auth/supabase';

interface ChatListProps {
  currentUserId: string;
  selectedId: string | null;
  onlineUsers: Set<string>;
  conversations: ConversationSummary[];
  loading: boolean;
  onSelect: (conversationId: string) => void;
  onGoToPeople: () => void;
}

export function ChatList({
  currentUserId,
  selectedId,
  onlineUsers,
  conversations,
  loading,
  onSelect,
  onGoToPeople,
}: ChatListProps) {
  const queryClient = useQueryClient();
  const [groupOpen, setGroupOpen] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  const contactsQuery = useQuery<ContactsListResponse>({
    queryKey: ['contacts'],
    enabled: groupOpen,
    queryFn: () =>
      invokeAuthedApi<ContactsListResponse>('contacts-api', { action: 'list' }),
  });

  const createGroupMutation = useMutation({
    mutationFn: (params: { title: string; memberIds: string[] }) =>
      invokeAuthedApi<{ conversationId: string }>('chat-api', {
        action: 'createGroup',
        ...params,
      }),
    onSuccess: (res) => {
      setGroupOpen(false);
      setGroupTitle('');
      setSelectedMembers([]);
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      onSelect(res.conversationId);
    },
  });

  const handleToggleMember = (id: string) => {
    setSelectedMembers((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleCreateGroup = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!groupTitle.trim() || selectedMembers.length === 0) return;
    createGroupMutation.mutate({
      title: groupTitle.trim(),
      memberIds: selectedMembers,
    });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-1 pb-3">
        <h2 className="text-[17px] font-semibold">{strings.nav.chats}</h2>

        <Dialog.Root open={groupOpen} onOpenChange={setGroupOpen}>
          <Dialog.Trigger asChild>
            <Button type="button" variant="secondary" className="px-3 py-1.5 text-[13px]">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{strings.chat.newGroup}</span>
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45" />
            <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[14px] bg-[var(--color-surface)] p-5 shadow-xl">
              <div className="flex items-center justify-between">
                <Dialog.Title className="text-[17px] font-semibold">
                  {strings.chat.newGroup}
                </Dialog.Title>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label={strings.common.cancel}
                    className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--color-surface-subtle)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </Dialog.Close>
              </div>

              <form onSubmit={handleCreateGroup} className="mt-4 flex flex-col gap-4">
                <Input
                  label={strings.chat.groupTitleLabel}
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value)}
                  placeholder={strings.chat.groupTitlePlaceholder}
                  required
                />

                <div className="flex max-h-52 flex-col gap-2 overflow-y-auto">
                  <span className="text-[13px] font-medium text-[var(--color-text-muted)]">
                    {strings.chat.selectMembers}
                  </span>
                  {contactsQuery.data?.accepted.map((c) => {
                    const checked = selectedMembers.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[14px] px-2 py-1.5 hover:bg-[var(--color-surface-subtle)]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleMember(c.id)}
                          className="h-4 w-4 accent-[#2B4BF2]"
                        />
                        <Avatar src={c.avatarUrl} name={c.displayName} size="sm" />
                        <span className="truncate text-[15px]">{c.displayName}</span>
                      </label>
                    );
                  })}
                </div>

                <Button
                  type="submit"
                  disabled={
                    createGroupMutation.isPending ||
                    !groupTitle.trim() ||
                    selectedMembers.length === 0
                  }
                >
                  {strings.chat.createGroup}
                </Button>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : conversations.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title={strings.chat.emptyListTitle}
          description={strings.chat.emptyListBody}
          action={
            <Button type="button" onClick={onGoToPeople}>
              {strings.chat.emptyListAction}
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-1 overflow-y-auto">
          {conversations.map((conv) => {
            const info = getConversationDisplay(conv, currentUserId);
            const isSelected = conv.id === selectedId;
            const isOnline = Boolean(info.otherId && onlineUsers.has(info.otherId));

            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelect(conv.id)}
                className={`flex min-h-[56px] w-full items-center gap-3 rounded-[14px] px-3 py-2 text-start transition-colors ${
                  isSelected
                    ? 'bg-[var(--color-surface-subtle)]'
                    : 'hover:bg-[var(--color-surface-subtle)]/60'
                }`}
              >
                <Avatar
                  src={info.avatarUrl}
                  name={info.title}
                  online={isOnline}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[15px] font-medium">
                      {info.title}
                    </span>
                    {conv.unreadCount > 0 ? (
                      <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[var(--color-cobalt)] px-1.5 py-0.5 text-[12px] font-semibold text-white">
                        {conv.unreadCount}
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-[13px] text-[var(--color-text-muted)]">
                    {conv.lastMessagePreview || ' '}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
