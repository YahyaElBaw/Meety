import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Settings, Users, Video } from 'lucide-react';
import type { CallType } from '../core/callStateMachine';
import {
  getConversationDisplay,
  type ChatMessage,
  type ConversationSummary,
} from '../core/chatTypes';
import { playNotificationChime } from '../core/notificationSound';
import { readSavedNavState, writeSavedActiveTab, writeSavedConversationId } from '../core/queryPersistence';
import { urlBase64ToUint8Array } from '../core/pushHelpers';
import {
  getPublicConfig,
  getSupabaseClient,
  invokeAuthedApi,
} from '../features/auth/supabase';
import type { UserProfile } from '../features/auth/useAuth';
import { useCallStore, type SelectedDevices } from '../features/calls/callStore';
import {
  CLIENT_DEVICE_ID,
  useCallSignaling,
} from '../features/calls/useCallSignaling';
import {
  playCallAcceptSfx,
  playCallEndSfx,
} from '../features/calls/useRingtone';
import { ChatList } from '../features/chat/ChatList';
import { ConversationView } from '../features/chat/ConversationView';
import { useOnlineUsers } from '../features/chat/usePresence';
import { usePwaUpdate } from '../features/pwa/usePwaUpdate';
import { strings } from '../strings/en';
import { Avatar } from './Avatar';
import { BrandLogo } from './BrandLogo';
import { EmptyState } from './EmptyState';
import { PullToRefresh } from './PullToRefresh';

const ActiveCallView = lazy(() =>
  import('../features/calls/ActiveCallView').then((m) => ({
    default: m.ActiveCallView,
  })),
);
const PreCallCheckModal = lazy(() =>
  import('../features/calls/PreCallCheckModal').then((m) => ({
    default: m.PreCallCheckModal,
  })),
);
const IncomingCallScreen = lazy(() =>
  import('../features/calls/IncomingCallScreen').then((m) => ({
    default: m.IncomingCallScreen,
  })),
);
const MeetHomeView = lazy(() =>
  import('../features/meetings/MeetHomeView').then((m) => ({
    default: m.MeetHomeView,
  })),
);
const PeopleView = lazy(() =>
  import('../features/contacts/PeopleView').then((m) => ({
    default: m.PeopleView,
  })),
);
const SettingsView = lazy(() =>
  import('../features/settings/SettingsView').then((m) => ({
    default: m.SettingsView,
  })),
);

type NavTab = 'meet' | 'chats' | 'people' | 'settings';

interface AppShellProps {
  profile: UserProfile;
}

export function AppShell({ profile }: AppShellProps) {
  const queryClient = useQueryClient();
  const initialNav = useRef(readSavedNavState());
  const [activeTab, setActiveTabState] = useState<NavTab>(
    initialNav.current.activeTab,
  );
  const [selectedConversationId, setSelectedConversationIdState] = useState<
    string | null
  >(initialNav.current.selectedConversationId);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [startingCall, setStartingCall] = useState(false);
  const [startCallError, setStartCallError] = useState<string | null>(null);
  const [messageToast, setMessageToast] = useState<{
    conversationId: string;
    senderName: string;
    body: string;
  } | null>(null);
  const activeTabRef = useRef<NavTab>(initialNav.current.activeTab);
  const selectedConvRef = useRef<string | null>(
    initialNav.current.selectedConversationId,
  );
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1024px)').matches
      : true,
  );
  const lastHiddenAtRef = useRef<number | null>(null);

  const setActiveTab = (tab: NavTab) => {
    activeTabRef.current = tab;
    setActiveTabState(tab);
    writeSavedActiveTab(tab);
  };

  const setSelectedConversationId = (id: string | null) => {
    selectedConvRef.current = id;
    setSelectedConversationIdState(id);
    writeSavedConversationId(id);
  };

  const onlineUsers = useOnlineUsers(profile.id);
  useCallSignaling(profile.id);

  const callState = useCallStore();
  const publicConfig = getPublicConfig();
  const { updateReady, applyUpdate, dismissUpdate } = usePwaUpdate();

  useEffect(() => {
    const catchUpQueries = () => {
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
      void queryClient.invalidateQueries({ queryKey: ['calls'] });
    };

    const onOnline = () => {
      setIsOnline(true);
      catchUpQueries();
    };
    const onOffline = () => setIsOnline(false);
    const onVisibility = () => {
      if (document.hidden) {
        lastHiddenAtRef.current = Date.now();
      } else if (
        lastHiddenAtRef.current !== null &&
        Date.now() - lastHiddenAtRef.current > 60_000
      ) {
        lastHiddenAtRef.current = null;
        catchUpQueries();
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);

    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(min-width: 1024px)')
        : null;
    const onMqChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq?.addEventListener('change', onMqChange);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
      mq?.removeEventListener('change', onMqChange);
    };
  }, [queryClient]);

  // Subscribe to user-level inbox broadcasts so incoming messages update immediately
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    const channel = client.channel(`user-inbox:${profile.id}`);
    channel
      .on('broadcast', { event: 'new_message' }, ({ payload }) => {
        const incoming = payload as ChatMessage | undefined;
        void queryClient.invalidateQueries({ queryKey: ['conversations'] });
        window.dispatchEvent(
          new CustomEvent('meety:new-message', { detail: payload }),
        );

        if (incoming && incoming.senderId !== profile.id) {
          const viewingThisChat =
            !document.hidden &&
            activeTabRef.current === 'chats' &&
            selectedConvRef.current === incoming.conversationId;

          if (!viewingThisChat) {
            playNotificationChime();
            const cachedConvs =
              queryClient.getQueryData<{ conversations: ConversationSummary[] }>(
                ['conversations'],
              )?.conversations ?? [];
            const conv = cachedConvs.find(
              (c) => c.id === incoming.conversationId,
            );
            const senderName =
              conv?.members.find((m) => m.id === incoming.senderId)
                ?.displayName || 'New message';
            const preview = incoming.body || 'Sent an attachment';
            setMessageToast({
              conversationId: incoming.conversationId,
              senderName,
              body: preview,
            });
            window.setTimeout(() => {
              setMessageToast((prev) =>
                prev?.conversationId === incoming.conversationId ? null : prev,
              );
            }, 5000);

            if (
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted' &&
              document.hidden
            ) {
              const n = new Notification(senderName, {
                body: preview,
                icon: '/app-icon.jpeg',
                tag: `chat-${incoming.conversationId}`,
              });
              n.onclick = () => {
                window.focus();
                setSelectedConversationId(incoming.conversationId);
                setActiveTab('chats');
                n.close();
              };
            }
          }
        }
      })
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [profile.id, queryClient]);

  // Silently ensure PushSubscription is registered when permission is already granted
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof Notification === 'undefined' ||
      Notification.permission !== 'granted' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !publicConfig.vapidPublicKey
    ) {
      return;
    }

    let active = true;
    void navigator.serviceWorker.ready
      .then(async (reg) => {
        if (!active) return;
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(
              publicConfig.vapidPublicKey,
            ) as BufferSource,
          });
        }
        const json = sub.toJSON();
        const p256dh = json.keys?.p256dh;
        const auth = json.keys?.auth;
        if (!json.endpoint || !p256dh || !auth || !active) return;
        await invokeAuthedApi('push-subscribe', {
          action: 'subscribe',
          endpoint: json.endpoint,
          p256dh,
          auth,
          deviceLabel: navigator.userAgent.slice(0, 80),
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [profile.id, publicConfig.vapidPublicKey]);

  const conversationsQuery = useQuery<{ conversations: ConversationSummary[] }>(
    {
      queryKey: ['conversations'],
      queryFn: () =>
        invokeAuthedApi<{ conversations: ConversationSummary[] }>('chat-api', {
          action: 'listConversations',
        }),
    },
  );

  const createDirectMutation = useMutation({
    mutationFn: (otherUserId: string) =>
      invokeAuthedApi<{ conversationId: string }>('chat-api', {
        action: 'createDirect',
        otherUserId,
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setSelectedConversationId(res.conversationId);
      setActiveTab('chats');
    },
  });

  const handleConfirmPreCall = async (devices: SelectedDevices) => {
    const target = callState.preCallTarget;
    if (!target) return;
    setStartCallError(null);
    setStartingCall(true);

    try {
      const res = await invokeAuthedApi<{
        callId: string;
        roomName: string;
        token: string;
        url: string | null;
        joinedExisting: boolean;
      }>('start-call', {
        conversationId: target.conversationId,
        type: target.callType,
      });

      const livekitUrl = res.url || publicConfig.livekitUrl;
      callState.startOutgoing(
        {
          callId: res.callId,
          conversationId: target.conversationId,
          roomName: res.roomName,
          callType: target.callType,
          peerId: target.peerId,
          peerName: target.peerName,
          peerAvatarUrl: target.peerAvatarUrl,
        },
        res.token,
        livekitUrl,
        devices,
      );

      if (res.joinedExisting) {
        callState.acceptIncoming(res.token, livekitUrl);
      }
    } catch (err) {
      setStartCallError(
        err instanceof Error ? err.message : 'Could not start call.',
      );
    } finally {
      setStartingCall(false);
    }
  };

  const handleAnswerIncoming = async () => {
    const call = callState.call;
    if (!call) return;
    callState.beginConnecting();
    try {
      const res = await invokeAuthedApi<{
        callId: string;
        roomName: string;
        token: string;
        url: string | null;
      }>('join-call', { callId: call.callId, deviceId: CLIENT_DEVICE_ID });
      callState.acceptIncoming(res.token, res.url || publicConfig.livekitUrl);
      playCallAcceptSfx();
    } catch {
      playCallEndSfx();
      callState.endCall('failed');
      callState.resetCall();
    }
  };

  const handleDeclineIncoming = async () => {
    const call = callState.call;
    if (!call) return;
    playCallEndSfx();
    try {
      await invokeAuthedApi('end-call', {
        callId: call.callId,
        action: 'decline',
      });
    } finally {
      callState.endCall('declined');
      callState.resetCall();
    }
  };

  const handleLeaveOrCancelCall = async () => {
    const call = callState.call;
    const status = callState.status;
    playCallEndSfx();
    callState.endCall('ended');
    callState.resetCall();
    if (!call) return;

    const action = status === 'outgoing' ? 'cancel' : 'leave';
    await invokeAuthedApi('end-call', { callId: call.callId, action }).catch(
      () => {},
    );
    void queryClient.invalidateQueries({ queryKey: ['calls-history'] });
    void queryClient.invalidateQueries({ queryKey: ['conversations'] });
  };

  const openPreCallForConversation = (
    conv: ConversationSummary,
    callType: CallType,
  ) => {
    const display = getConversationDisplay(conv, profile.id);
    setStartCallError(null);
    callState.openPreCall({
      conversationId: conv.id,
      peerId: display.otherId ?? conv.id,
      peerName: display.title,
      peerAvatarUrl: display.avatarUrl,
      callType,
    });
  };

  const conversations = conversationsQuery.data?.conversations ?? [];
  const activeConversation =
    conversations.find((c) => c.id === selectedConversationId) ?? null;

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof MessageSquare;
  }> = [
    { id: 'meet', label: strings.nav.meet, icon: Video },
    { id: 'chats', label: strings.nav.chats, icon: MessageSquare },
    { id: 'people', label: strings.nav.people, icon: Users },
    { id: 'settings', label: strings.nav.settings, icon: Settings },
  ];

  const renderDesktopCenter = () => {
    return (
      <>
        <div className={activeTab === 'meet' ? 'h-full' : 'hidden'}>
          <MeetHomeView
            currentUserId={profile.id}
            onJoinMeetingAsHost={(res) => {
              const livekitUrl = res.url || publicConfig.livekitUrl;
              callState.startOutgoing(
                {
                  callId: res.meetingId,
                  conversationId: '',
                  roomName: res.roomName,
                  callType: 'video',
                  peerId: 'meeting',
                  peerName: res.title,
                  peerAvatarUrl: null,
                },
                res.token,
                livekitUrl,
                {},
              );
              callState.acceptIncoming(res.token, livekitUrl);
            }}
            onCallBack={(item) => {
              setStartCallError(null);
              callState.openPreCall({
                conversationId: item.conversationId,
                peerId: item.peer.id,
                peerName: item.peer.displayName,
                peerAvatarUrl: item.peer.avatarUrl,
                callType: item.type,
              });
            }}
          />
        </div>

        <div className={activeTab === 'people' ? 'h-full' : 'hidden'}>
          <PeopleView
            onlineUsers={onlineUsers}
            onOpenDirectChat={(id) => createDirectMutation.mutate(id)}
          />
        </div>

        <div className={activeTab === 'settings' ? 'h-full' : 'hidden'}>
          <SettingsView profile={profile} />
        </div>

        <div className={activeTab === 'chats' ? 'h-full' : 'hidden'}>
          {activeConversation ? (
            <ConversationView
              conversation={activeConversation}
              currentUserId={profile.id}
              currentUserName={profile.display_name || profile.username || 'User'}
              onlineUsers={onlineUsers}
              onStartCall={(type) =>
                openPreCallForConversation(activeConversation, type)
              }
            />
          ) : (
            <EmptyState
              icon={<MessageSquare className="h-6 w-6" aria-hidden="true" />}
              title={strings.chat.selectConversationTitle}
              description={strings.chat.selectConversationBody}
            />
          )}
        </div>
      </>
    );
  };

  const renderMobileContent = () => {
    if (activeTab === 'chats') {
      if (activeConversation) {
        return (
          <ConversationView
            conversation={activeConversation}
            currentUserId={profile.id}
            currentUserName={profile.display_name || profile.username || 'User'}
            onlineUsers={onlineUsers}
            onStartCall={(type) =>
              openPreCallForConversation(activeConversation, type)
            }
            onBack={() => setSelectedConversationId(null)}
          />
        );
      }
      return (
        <div className="h-full p-4">
          <ChatList
            currentUserId={profile.id}
            selectedId={selectedConversationId}
            onlineUsers={onlineUsers}
            conversations={conversations}
            loading={conversationsQuery.isLoading}
            onSelect={(id) => setSelectedConversationId(id)}
            onGoToPeople={() => setActiveTab('people')}
          />
        </div>
      );
    }
    return renderDesktopCenter();
  };

  return (
    <div
      data-testid="app-shell"
      className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--color-bg)] text-[var(--color-text)]"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingInlineStart: 'env(safe-area-inset-left)',
        paddingInlineEnd: 'env(safe-area-inset-right)',
      }}
    >
      {messageToast ? (
        <div
          role="status"
          className="fixed right-4 top-4 z-50 flex max-w-sm items-center gap-3 rounded-[14px] border border-[var(--color-welcome-line,rgba(255,255,255,0.12))] bg-[var(--color-surface)] p-3.5 text-[var(--color-text)] shadow-lg"
        >
          <button
            type="button"
            onClick={() => {
              setSelectedConversationId(messageToast.conversationId);
              setActiveTab('chats');
              setMessageToast(null);
            }}
            className="min-w-0 flex-1 cursor-pointer text-start"
          >
            <p className="truncate text-[14px] font-semibold">
              {messageToast.senderName}
            </p>
            <p className="truncate text-[13px] text-[var(--color-text-muted)]">
              {messageToast.body}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setMessageToast(null)}
            aria-label="Dismiss notification"
            className="min-h-[36px] shrink-0 cursor-pointer rounded-[8px] px-2 text-[12px] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {updateReady && callState.status === 'idle' ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 bg-[var(--color-cobalt)] px-4 py-2 text-[13px] text-white"
        >
          <span>A new version is ready</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={applyUpdate}
              className="min-h-[32px] cursor-pointer rounded-[8px] bg-white px-3 text-[13px] font-semibold text-[var(--color-ink)]"
            >
              Update
            </button>
            <button
              type="button"
              onClick={dismissUpdate}
              className="min-h-[32px] cursor-pointer rounded-[8px] px-2 text-[13px] text-white/90 hover:text-white"
            >
              Later
            </button>
          </div>
        </div>
      ) : null}

      {!isOnline ? (
        <div
          role="status"
          className="bg-[var(--color-ink)] px-4 py-2 text-center text-[13px] text-white"
        >
          {strings.common.offlineBanner}
        </div>
      ) : null}

      {isDesktop ? (
        <div className="grid min-h-0 flex-1 grid-cols-[320px_1fr_280px]">
          <aside className="flex min-h-0 flex-col bg-[var(--color-surface)] p-4">
          <div className="flex items-center justify-between pb-4">
            <BrandLogo variant="wordmark" />
            <Avatar
              src={profile.avatar_url}
              name={profile.display_name || profile.username || '?'}
              size="sm"
              online
            />
          </div>

          <nav aria-label="Primary" className="mb-4 grid grid-cols-4 gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-label={item.label}
                  title={item.label}
                  className={`flex min-h-[44px] items-center justify-center rounded-[14px] transition-colors ${
                    active
                      ? 'bg-[var(--color-cobalt)] text-white'
                      : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </button>
              );
            })}
          </nav>

          <div className="min-h-0 flex-1">
            <ChatList
              currentUserId={profile.id}
              selectedId={selectedConversationId}
              onlineUsers={onlineUsers}
              conversations={conversations}
              loading={conversationsQuery.isLoading}
              onSelect={(id) => {
                setSelectedConversationId(id);
                setActiveTab('chats');
              }}
              onGoToPeople={() => setActiveTab('people')}
            />
          </div>
        </aside>

        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <Suspense fallback={null}>{renderDesktopCenter()}</Suspense>
        </main>

        <aside className="flex flex-col bg-[var(--color-surface)] p-5">
          {activeConversation && activeTab === 'chats' ? (
            <div className="flex flex-col gap-3">
              <h2 className="text-[15px] font-semibold">
                {getConversationDisplay(activeConversation, profile.id).title}
              </h2>
              <p className="text-[13px] font-medium text-[var(--color-text-muted)]">
                {strings.chat.membersTitle}
              </p>
              <div className="flex flex-col gap-2">
                {activeConversation.members.map((m) => (
                  <div key={m.id} className="flex items-center gap-2.5">
                    <Avatar
                      src={m.avatarUrl}
                      name={m.displayName || m.username || '?'}
                      size="sm"
                      online={onlineUsers.has(m.id)}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium">
                        {m.displayName}
                      </p>
                      {m.username ? (
                        <p className="truncate text-[12px] text-[var(--color-text-muted)]">
                          @{m.username}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="my-auto">
              <h2 className="text-[15px] font-semibold">
                {strings.empty.detailsTitle}
              </h2>
              <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">
                {strings.empty.detailsBody}
              </p>
            </div>
          )}
        </aside>
      </div>
      ) : (
        <>
          <PullToRefresh
            disabled={callState.status !== 'idle'}
            onRefresh={async () => {
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['profile'] }),
                queryClient.invalidateQueries({ queryKey: ['conversations'] }),
                queryClient.invalidateQueries({ queryKey: ['meetings'] }),
                queryClient.invalidateQueries({ queryKey: ['contacts'] }),
                queryClient.invalidateQueries({ queryKey: ['calls'] }),
                queryClient.invalidateQueries({ queryKey: ['calls-history'] }),
              ]);
            }}
            className="flex min-h-0 flex-1 flex-col overflow-y-auto"
          >
            <main className="flex min-h-0 flex-1 flex-col">
              {!activeConversation || activeTab !== 'chats' ? (
                <header className="flex items-center justify-between bg-[var(--color-surface)] px-4 py-3">
                  <BrandLogo variant="wordmark" />
                  <Avatar
                    src={profile.avatar_url}
                    name={profile.display_name || profile.username || '?'}
                    size="sm"
                    online
                  />
                </header>
              ) : null}
              <div className="min-h-0 flex-1">
                <Suspense fallback={null}>{renderMobileContent()}</Suspense>
              </div>
            </main>
          </PullToRefresh>

          {!activeConversation || activeTab !== 'chats' ? (
            <nav
              aria-label="Bottom navigation"
              className="grid grid-cols-4 bg-[var(--color-surface)] px-2 pt-1"
              style={{
                paddingBottom: 'max(8px, env(safe-area-inset-bottom))',
              }}
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[14px] py-1.5 text-[13px] font-medium ${
                      active
                        ? 'text-[var(--color-cobalt)]'
                        : 'text-[var(--color-text-muted)]'
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          ) : null}
        </>
      )}

      <Suspense fallback={null}>
        <PreCallCheckModal
          target={callState.preCallTarget}
          starting={startingCall}
          error={startCallError}
          onClose={callState.closePreCall}
          onConfirm={handleConfirmPreCall}
        />

        {callState.status === 'incoming' && callState.call ? (
          <IncomingCallScreen
            call={callState.call}
            onAnswer={handleAnswerIncoming}
            onDecline={handleDeclineIncoming}
          />
        ) : null}

        {(callState.status === 'outgoing' ||
          callState.status === 'connecting' ||
          callState.status === 'active' ||
          callState.status === 'reconnecting') &&
        callState.call &&
        callState.token &&
        callState.livekitUrl ? (
          <ActiveCallView
            call={callState.call}
            status={callState.status}
            token={callState.token}
            livekitUrl={callState.livekitUrl}
            devices={callState.devices}
            minimised={callState.minimised}
            conversation={
              conversations.find(
                (c) => c.id === callState.call?.conversationId,
              ) ?? null
            }
            currentUserId={profile.id}
            currentUserName={profile.display_name || profile.username || 'User'}
            onlineUsers={onlineUsers}
            onMinimiseChange={callState.setMinimised}
            onConnected={callState.markConnected}
            onReconnecting={callState.markReconnecting}
            onReconnected={() => {
              if (callState.status === 'outgoing') {
                callState.beginConnecting();
              }
              callState.markConnected();
            }}
            onEnd={handleLeaveOrCancelCall}
          />
        ) : null}
      </Suspense>
    </div>
  );
}
