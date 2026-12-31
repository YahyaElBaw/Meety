import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link2, MessageSquare, Search, ShieldBan, UserPlus } from 'lucide-react';
import type { ContactsListResponse, ProfileSummary } from '../../core/chatTypes';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { Input } from '../../ui/Input';
import { Skeleton } from '../../ui/Skeleton';
import { invokeAuthedApi } from '../auth/supabase';

interface PeopleViewProps {
  onlineUsers: Set<string>;
  onOpenDirectChat: (otherUserId: string) => void;
}

export function PeopleView({
  onlineUsers,
  onOpenDirectChat,
}: PeopleViewProps) {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const clean = username.trim().replace(/^@+/, '');
    if (clean.length < 2) {
      setDebouncedQuery('');
      return;
    }
    const id = window.setTimeout(() => {
      setDebouncedQuery(clean);
    }, 250);
    return () => window.clearTimeout(id);
  }, [username]);

  const searchQuery = useQuery<{ results: ProfileSummary[] }>({
    queryKey: ['profile-search', debouncedQuery],
    enabled: debouncedQuery.length >= 2,
    queryFn: () =>
      invokeAuthedApi<{ results: ProfileSummary[] }>('profile-api', {
        action: 'search',
        query: debouncedQuery,
      }),
  });

  const contactsQuery = useQuery<ContactsListResponse>({
    queryKey: ['contacts'],
    queryFn: () => invokeAuthedApi<ContactsListResponse>('contacts-api', { action: 'list' }),
  });

  const addMutation = useMutation({
    mutationFn: (targetUsername: string) =>
      invokeAuthedApi<{ status: string }>('contacts-api', {
        action: 'addByUsername',
        username: targetUsername,
      }),
    onSuccess: (res) => {
      setError(null);
      setUsername('');
      setFeedback(
        res.status === 'accepted'
          ? strings.people.requestAccepted
          : strings.people.requestSent,
      );
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
    },
    onError: (err) => {
      setFeedback(null);
      setError(err instanceof Error ? err.message : 'Could not add contact.');
    },
  });

  const respondMutation = useMutation({
    mutationFn: (params: { requesterId: string; accept: boolean }) =>
      invokeAuthedApi('contacts-api', {
        action: 'respond',
        ...params,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
    },
  });

  const blockMutation = useMutation({
    mutationFn: (params: { targetUserId: string; block: boolean }) =>
      invokeAuthedApi('contacts-api', {
        action: params.block ? 'block' : 'unblock',
        targetUserId: params.targetUserId,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      invokeAuthedApi<{ code: string }>('contacts-api', {
        action: 'createInvite',
      }),
    onSuccess: async (res) => {
      const url = `${window.location.origin}/invite/${res.code}`;
      try {
        await navigator.clipboard.writeText(url);
        setFeedback(strings.people.inviteCopied);
      } catch {
        setFeedback(url);
      }
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Could not create invite.');
    },
  });

  const handleAdd = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const clean = username.trim().replace(/^@+/, '');
    if (!clean) return;
    addMutation.mutate(clean);
  };

  const data = contactsQuery.data;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[22px] font-semibold tracking-tight">
          {strings.people.title}
        </h1>
        <Button
          type="button"
          variant="secondary"
          onClick={() => inviteMutation.mutate()}
          disabled={inviteMutation.isPending}
        >
          <Link2 className="h-4 w-4" aria-hidden="true" />
          <span>{strings.people.createInviteButton}</span>
        </Button>
      </div>

      <Card>
        <form onSubmit={handleAdd} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label={strings.people.addByUsernameLabel}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={strings.people.addByUsernamePlaceholder}
              autoCapitalize="none"
              autoCorrect="off"
            />
          </div>
          <Button type="submit" disabled={addMutation.isPending}>
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>{strings.people.addButton}</span>
          </Button>
        </form>

        {debouncedQuery.length >= 2 ? (
          <div className="mt-3 flex flex-col gap-2 border-t border-[var(--color-surface-subtle)] pt-3">
            {searchQuery.isLoading ? (
              <p className="text-[13px] text-[var(--color-text-muted)]">
                {strings.people.searching}
              </p>
            ) : (searchQuery.data?.results.length ?? 0) === 0 ? (
              <p className="text-[13px] text-[var(--color-text-muted)]">
                {strings.people.noSearchResults}
              </p>
            ) : (
              searchQuery.data?.results.map((person) => {
                const isAccepted = data?.accepted.some((c) => c.id === person.id);
                const isOutgoing = data?.outgoing.some((c) => c.id === person.id);
                return (
                  <div
                    key={person.id}
                    className="flex items-center justify-between gap-3 rounded-[14px] px-2 py-1.5 hover:bg-[var(--color-surface-subtle)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar
                        src={person.avatarUrl}
                        name={person.displayName || person.username || '?'}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-medium">
                          {person.displayName}
                        </p>
                        {person.username ? (
                          <p className="truncate text-[13px] text-[var(--color-text-muted)]">
                            @{person.username}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    {isAccepted ? (
                      <span className="text-[13px] text-[var(--color-green)]">
                        {strings.people.alreadyConnected}
                      </span>
                    ) : isOutgoing ? (
                      <span className="text-[13px] text-[var(--color-text-muted)]">
                        {strings.people.pendingStatus}
                      </span>
                    ) : person.username ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={addMutation.isPending}
                        onClick={() => addMutation.mutate(person.username!)}
                      >
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                        <span>{strings.people.addButton}</span>
                      </Button>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        ) : null}

        {feedback ? (
          <p className="mt-2 text-[13px] text-[var(--color-green)]">{feedback}</p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-2 text-[13px] text-[var(--color-red)]">
            {error}
          </p>
        ) : null}
      </Card>

      {contactsQuery.isLoading ? (
        <Card className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </Card>
      ) : null}

      {data && data.incoming.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-[15px] font-semibold">{strings.people.incomingTitle}</h2>
          {data.incoming.map((person) => (
            <div key={person.id} className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar src={person.avatarUrl} name={person.displayName} />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-medium">{person.displayName}</p>
                  {person.username ? (
                    <p className="truncate text-[13px] text-[var(--color-text-muted)]">
                      @{person.username}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  onClick={() =>
                    respondMutation.mutate({ requesterId: person.id, accept: true })
                  }
                >
                  {strings.people.accept}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    respondMutation.mutate({ requesterId: person.id, accept: false })
                  }
                >
                  {strings.people.decline}
                </Button>
              </div>
            </div>
          ))}
        </Card>
      ) : null}

      {data && data.accepted.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-[15px] font-semibold">{strings.people.contactsTitle}</h2>
          {data.accepted.map((person) => (
            <div key={person.id} className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar
                  src={person.avatarUrl}
                  name={person.displayName}
                  online={onlineUsers.has(person.id)}
                />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-medium">{person.displayName}</p>
                  {person.username ? (
                    <p className="truncate text-[13px] text-[var(--color-text-muted)]">
                      @{person.username}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  onClick={() => onOpenDirectChat(person.id)}
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{strings.people.message}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={strings.people.block}
                  onClick={() =>
                    blockMutation.mutate({ targetUserId: person.id, block: true })
                  }
                >
                  <ShieldBan className="h-4 w-4 text-[var(--color-red)]" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ))}
        </Card>
      ) : null}

      {data &&
      data.accepted.length === 0 &&
      data.incoming.length === 0 &&
      data.outgoing.length === 0 ? (
        <EmptyState
          icon={<UserPlus className="h-6 w-6" aria-hidden="true" />}
          title={strings.people.emptyTitle}
          description={strings.people.emptyBody}
        />
      ) : null}

      {data && data.blocked.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-[15px] font-semibold">{strings.people.blockedTitle}</h2>
          {data.blocked.map((person) => (
            <div key={person.id} className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar src={person.avatarUrl} name={person.displayName} />
                <span className="truncate text-[15px]">{person.displayName}</span>
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  blockMutation.mutate({ targetUserId: person.id, block: false })
                }
              >
                {strings.people.unblock}
              </Button>
            </div>
          ))}
        </Card>
      ) : null}
    </div>
  );
}
