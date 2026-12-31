import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VideoTrack,
  isTrackReference,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useTracks,
} from '@livekit/components-react';
import {
  BackgroundBlur,
  supportsBackgroundProcessors,
} from '@livekit/track-processors';
import {
  ConnectionQuality,
  ConnectionState,
  LocalVideoTrack,
  RoomEvent,
  Track,
  type Participant,
} from 'livekit-client';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Hand,
  Maximize,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  MoreHorizontal,
  PhoneOff,
  PictureInPicture2,
  Send,
  Sparkles,
  Users,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { getGroupGridClass } from '../../core/callLayout';
import type { ActiveCallInfo } from '../../core/callStateMachine';
import type { ChatMessage, ConversationSummary } from '../../core/chatTypes';
import {
  buildAudioCaptureDefaults,
  buildScreenShareOptions,
  buildVideoCaptureDefaults,
} from '../../core/media/quality';
import { QualityManager } from '../../core/media/qualityManager';
import { extractConnectionStats } from '../../core/media/statsCollector';
import {
  getGridPageSize,
  paginateItems,
  resolveEffectiveLayout,
  upsertRaisedHand,
  type MeetingLayoutMode,
  type RaisedHandEntry,
} from '../../core/meetings/layoutEngine';
import { isAppleTouchDevice } from '../../core/pushHelpers';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';
import { getSupabaseClient, invokeAuthedApi } from '../auth/supabase';
import { ConversationView } from '../chat/ConversationView';
import { useVisualViewportKeyboardOffset } from '../chat/useVisualViewportOffset';
import {
  MeetingChatPanel,
  type MeetingChatItem,
} from '../meetings/MeetingChatPanel';
import { MeetingPeoplePanel } from '../meetings/MeetingPeoplePanel';
import { useCallStore, type SelectedDevices } from './callStore';
import { ConnectionDetailsPanel } from './ConnectionDetailsPanel';
import { SignalIndicator } from './SignalIndicator';
import { useRoomInstance } from './useRoomInstance';
import { useWakeLock } from './useWakeLock';

interface ActiveCallViewProps {
  call: ActiveCallInfo;
  status: 'outgoing' | 'connecting' | 'active' | 'reconnecting';
  token: string;
  livekitUrl: string;
  devices: SelectedDevices;
  minimised: boolean;
  conversation: ConversationSummary | null;
  currentUserId: string;
  currentUserName: string;
  onlineUsers: Set<string>;
  onMinimiseChange: (minimised: boolean) => void;
  onConnected: () => void;
  onReconnecting: () => void;
  onReconnected: () => void;
  onEnd: () => void;
}

export function ActiveCallView({
  call,
  status,
  token,
  livekitUrl,
  devices,
  minimised,
  conversation,
  currentUserId,
  currentUserName,
  onlineUsers,
  onMinimiseChange,
  onConnected,
  onReconnecting,
  onReconnected,
  onEnd,
}: ActiveCallViewProps) {
  const mediaPrefs = useCallStore((s) => s.mediaPrefs);
  const isMobile =
    typeof navigator !== 'undefined' &&
    isAppleTouchDevice(navigator.userAgent, navigator.maxTouchPoints ?? 0);

  const effectivePrefs = useMemo(
    () => ({ ...mediaPrefs, isMobile }),
    [isMobile, mediaPrefs],
  );
  const room = useRoomInstance(`${call.callId}:${token}`, effectivePrefs);

  const audioOpts = useMemo(
    () =>
      devices.audioInputId
        ? {
            ...buildAudioCaptureDefaults(effectivePrefs),
            deviceId: { ideal: devices.audioInputId },
          }
        : buildAudioCaptureDefaults(effectivePrefs),
    [devices.audioInputId, effectivePrefs],
  );

  const videoOpts = useMemo(
    () =>
      call.callType === 'video'
        ? buildVideoCaptureDefaults(effectivePrefs, devices.videoInputId)
        : false,
    [call.callType, devices.videoInputId, effectivePrefs],
  );

  return (
    <LiveKitRoom
      room={room}
      serverUrl={livekitUrl}
      token={token}
      connect={true}
      audio={audioOpts}
      video={videoOpts}
      onConnected={onConnected}
      onDisconnected={onEnd}
    >
      <ActiveCallStage
        call={call}
        status={status}
        devices={devices}
        minimised={minimised}
        conversation={conversation}
        currentUserId={currentUserId}
        currentUserName={currentUserName}
        onlineUsers={onlineUsers}
        onMinimiseChange={onMinimiseChange}
        onReconnecting={onReconnecting}
        onReconnected={onReconnected}
        onEnd={onEnd}
      />
    </LiveKitRoom>
  );
}

interface ActiveCallStageProps {
  call: ActiveCallInfo;
  status: 'outgoing' | 'connecting' | 'active' | 'reconnecting';
  devices: SelectedDevices;
  minimised: boolean;
  conversation: ConversationSummary | null;
  currentUserId: string;
  currentUserName: string;
  onlineUsers: Set<string>;
  onMinimiseChange: (minimised: boolean) => void;
  onReconnecting: () => void;
  onReconnected: () => void;
  onEnd: () => void;
}

function ActiveCallStage({
  call,
  status,
  devices,
  minimised,
  conversation,
  currentUserId,
  currentUserName,
  onlineUsers,
  onMinimiseChange,
  onReconnecting,
  onReconnected,
  onEnd,
}: ActiveCallStageProps) {
  const room = useRoomContext();
  const {
    localParticipant,
    isMicrophoneEnabled,
    isCameraEnabled,
    isScreenShareEnabled,
    cameraTrack,
  } = useLocalParticipant();
  const participants = useParticipants();
  const cameraTracks = useTracks([Track.Source.Camera], {
    onlySubscribed: false,
  });
  const screenTracks = useTracks([Track.Source.ScreenShare], {
    onlySubscribed: false,
  });

  const [canPlaybackAudio, setCanPlaybackAudio] = useState(
    room.canPlaybackAudio,
  );
  const [weakConnection, setWeakConnection] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedOutputId, setSelectedOutputId] = useState(
    devices.audioOutputId ?? '',
  );
  const [mediaAnnouncement, setMediaAnnouncement] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [unmutePrompt, setUnmutePrompt] = useState(false);
  const [proposeAudioOnly, setProposeAudioOnly] = useState(false);
  const [layoutMode, setLayoutMode] = useState<MeetingLayoutMode>('auto');
  const [gridPage, setGridPage] = useState(0);
  const [pinnedIdentity, setPinnedIdentity] = useState<string | null>(null);
  const [debouncedSpeakerId, setDebouncedSpeakerId] = useState<string | null>(
    null,
  );
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [meetingMessages, setMeetingMessages] = useState<MeetingChatItem[]>([]);
  const [reactions, setReactions] = useState<
    Array<{ id: string; senderName: string; emoji: string }>
  >([]);
  const [quickReply, setQuickReply] = useState('');
  const [sendingQuickReply, setSendingQuickReply] = useState(false);
  const [floatingBubbles, setFloatingBubbles] = useState<
    Array<{ id: string; senderName: string; body: string }>
  >([]);
  const [raisedHandQueue, setRaisedHandQueue] = useState<RaisedHandEntry[]>([]);
  const [blurEnabled, setBlurEnabled] = useState(false);
  const [videoShareMode, setVideoShareMode] = useState(false);

  const isMobile =
    typeof navigator !== 'undefined' &&
    isAppleTouchDevice(navigator.userAgent, navigator.maxTouchPoints ?? 0);

  const controlsBarRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const keyboardOffset = useVisualViewportKeyboardOffset();

  const supportsScreenShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getDisplayMedia === 'function';

  const supportsAudioOutputSwitch =
    typeof HTMLMediaElement !== 'undefined' &&
    'setSinkId' in HTMLMediaElement.prototype &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.enumerateDevices === 'function';

  const supportsBlur = useMemo(() => {
    try {
      return supportsBackgroundProcessors();
    } catch {
      return false;
    }
  }, []);

  useWakeLock(status === 'active' || status === 'reconnecting');

  const pushBubble = useCallback(
    (id: string, senderName: string, body: string) => {
      setFloatingBubbles((prev) => {
        if (prev.some((b) => b.id === id)) return prev;
        return [...prev.slice(-2), { id, senderName, body }];
      });
      window.setTimeout(() => {
        setFloatingBubbles((prev) => prev.filter((b) => b.id !== id));
      }, 5000);
    },
    [],
  );

  // Listen for live chat messages during the call to display floating bubbles
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || !conversation?.id) return;

    const channel = client.channel(`chat:${conversation.id}`, {
      config: { broadcast: { self: false } },
    });

    channel
      .on('broadcast', { event: 'new_message' }, ({ payload }) => {
        const msg = payload as ChatMessage;
        const text =
          msg.body ||
          (msg.kind === 'image'
            ? 'Sent an image'
            : msg.kind === 'video'
              ? 'Sent a video'
              : msg.attachment?.fileName || 'Sent a file');
        const sender = conversation.members.find((m) => m.id === msg.senderId);
        const senderName =
          msg.senderId === currentUserId
            ? strings.calls.youLabel
            : sender?.displayName || sender?.username || 'Message';
        pushBubble(msg.id, senderName, text);
      })
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [conversation, currentUserId, pushBubble]);

  const handleSendQuickReply = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = quickReply.trim();
    if (!text || !conversation?.id || sendingQuickReply) return;
    setSendingQuickReply(true);
    setQuickReply('');

    try {
      const res = await invokeAuthedApi<{ message: ChatMessage }>('chat-api', {
        action: 'sendMessage',
        conversationId: conversation.id,
        kind: 'text',
        body: text,
        clientId: crypto.randomUUID(),
      });
      pushBubble(res.message.id, strings.calls.youLabel, text);

      const client = getSupabaseClient();
      if (client) {
        const ch = client.channel(`chat:${conversation.id}`);
        void ch.send({
          type: 'broadcast',
          event: 'new_message',
          payload: res.message,
        });
      }
    } finally {
      setSendingQuickReply(false);
    }
  };

  const isMeetingCall = call.peerId === 'meeting' || !call.conversationId;
  const hasRemoteParticipant = participants.some((p) => !p.isLocal);
  const hasHadRemoteRef = useRef(false);
  if (hasRemoteParticipant) {
    hasHadRemoteRef.current = true;
  }

  // If caller is still in 'outgoing' when a remote participant joins, mark call active
  useEffect(() => {
    if (status === 'outgoing' && hasRemoteParticipant) {
      onReconnected();
    }
  }, [hasRemoteParticipant, onReconnected, status]);

  // For 1-to-1 calls, start the timer only after both sides have joined
  useEffect(() => {
    if (status !== 'active') return;
    if (!isMeetingCall && !hasRemoteParticipant) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasRemoteParticipant, isMeetingCall, status]);

  // For 1-to-1 calls, if the other side leaves after joining, end for this side too
  useEffect(() => {
    if (isMeetingCall) return;
    if (hasHadRemoteRef.current && !hasRemoteParticipant && status === 'active') {
      onEnd();
    }
  }, [hasRemoteParticipant, isMeetingCall, onEnd, status]);

  useEffect(() => {
    if (devices.audioOutputId && supportsAudioOutputSwitch) {
      void room
        .switchActiveDevice('audiooutput', devices.audioOutputId)
        .catch(() => {});
    }
  }, [devices.audioOutputId, room, supportsAudioOutputSwitch]);

  useEffect(() => {
    if (!supportsAudioOutputSwitch) return;
    let active = true;
    const load = async () => {
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        if (!active) return;
        setAudioOutputs(list.filter((d) => d.kind === 'audiooutput'));
      } catch {
        // Ignore
      }
    };
    void load();
    navigator.mediaDevices.addEventListener('devicechange', load);
    return () => {
      active = false;
      navigator.mediaDevices.removeEventListener('devicechange', load);
    };
  }, [supportsAudioOutputSwitch]);

  // 1.5s active-speaker debounce so Speaker layout does not jump rapidly
  useEffect(() => {
    const activeSpeaker = participants.find((p) => !p.isLocal && p.isSpeaking);
    if (!activeSpeaker || activeSpeaker.identity === debouncedSpeakerId) {
      return;
    }
    const id = window.setTimeout(() => {
      setDebouncedSpeakerId(activeSpeaker.identity);
    }, 1500);
    return () => window.clearTimeout(id);
  }, [debouncedSpeakerId, participants]);

  // Room events: audio playback, reconnection, connection quality, entry chime, DataChannel
  useEffect(() => {
    const onAudioPlayback = () => setCanPlaybackAudio(room.canPlaybackAudio);
    const onConnState = (state: ConnectionState) => {
      if (state === ConnectionState.Reconnecting) {
        onReconnecting();
      } else if (state === ConnectionState.Connected) {
        onReconnected();
      }
    };
    const onQualityChanged = (
      quality: ConnectionQuality,
      participant: Participant,
    ) => {
      if (participant.isLocal) {
        setWeakConnection(
          quality === ConnectionQuality.Poor ||
            quality === ConnectionQuality.Lost,
        );
      }
    };
    const onParticipantConnected = () => {
      // Gentle entry chime when <= 5 people are in the room
      if (room.remoteParticipants.size + 1 <= 5 && typeof window !== 'undefined') {
        try {
          const AudioCtx = window.AudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = 660;
            gain.gain.setValueAtTime(0.04, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(
              0.0001,
              ctx.currentTime + 0.18,
            );
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.2);
            window.setTimeout(() => void ctx.close().catch(() => {}), 300);
          }
        } catch {
          // Ignore audio context errors
        }
      }
    };
    const onDataReceived = (
      payload: Uint8Array,
      participant?: Participant,
    ) => {
      if (!participant) return;
      try {
        const parsed = JSON.parse(new TextDecoder().decode(payload)) as {
          type?: string;
          raised?: boolean;
          raisedAt?: number;
          emoji?: string;
          id?: string;
          body?: string;
          createdAt?: string;
        };
        const senderName = participant.name || participant.identity;

        if (parsed.type === 'raise_hand') {
          const raised = Boolean(parsed.raised);
          setRaisedHandQueue((prev) =>
            upsertRaisedHand(
              prev,
              {
                identity: participant.identity,
                name: senderName,
                raisedAt: parsed.raisedAt ?? Date.now(),
              },
              raised,
            ),
          );
          if (raised) {
            setMediaAnnouncement(strings.calls.handRaisedNotice(senderName));
          }
        } else if (parsed.type === 'reaction' && parsed.emoji) {
          const reactionId = parsed.id ?? `${Date.now()}-${Math.random()}`;
          setReactions((prev) => [
            ...prev.slice(-4),
            { id: reactionId, senderName, emoji: parsed.emoji! },
          ]);
          window.setTimeout(() => {
            setReactions((prev) => prev.filter((r) => r.id !== reactionId));
          }, 3000);
        } else if (parsed.type === 'ask_unmute') {
          setUnmutePrompt(true);
        } else if (parsed.type === 'meeting_chat' && parsed.body) {
          const item: MeetingChatItem = {
            id: parsed.id ?? `${Date.now()}-${Math.random()}`,
            senderIdentity: participant.identity,
            senderName,
            body: parsed.body,
            createdAt: parsed.createdAt ?? new Date().toISOString(),
          };
          setMeetingMessages((prev) => [...prev, item]);
          pushBubble(item.id, senderName, item.body);
          if (!chatOpen) {
            setUnreadChatCount((c) => c + 1);
          }
        }
      } catch {
        // Ignore malformed data packets
      }
    };

    room.on(RoomEvent.AudioPlaybackStatusChanged, onAudioPlayback);
    room.on(RoomEvent.ConnectionStateChanged, onConnState);
    room.on(RoomEvent.ConnectionQualityChanged, onQualityChanged);
    room.on(RoomEvent.ParticipantConnected, onParticipantConnected);
    room.on(RoomEvent.DataReceived, onDataReceived);

    return () => {
      room.off(RoomEvent.AudioPlaybackStatusChanged, onAudioPlayback);
      room.off(RoomEvent.ConnectionStateChanged, onConnState);
      room.off(RoomEvent.ConnectionQualityChanged, onQualityChanged);
      room.off(RoomEvent.ParticipantConnected, onParticipantConnected);
      room.off(RoomEvent.DataReceived, onDataReceived);
    };
  }, [chatOpen, onReconnected, onReconnecting, pushBubble, room]);

  // QualityManager 2-second adaptation loop
  useEffect(() => {
    if (status !== 'active') return;
    const manager = new QualityManager('auto');

    const id = window.setInterval(async () => {
      try {
        const reports: RTCStatsReport[] = [];
        for (const pub of room.localParticipant.videoTrackPublications.values()) {
          if (pub.track) {
            const report = await pub.track.getRTCStatsReport();
            if (report) reports.push(report);
          }
        }
        if (reports.length === 0) return;

        const { snapshot } = extractConnectionStats(reports);
        const action = manager.evaluate({
          rttMs: snapshot.rttMs,
          packetLossPct: snapshot.packetLossPct,
        });

        if (action.disableBlur && blurEnabled) {
          setBlurEnabled(false);
        }
        setProposeAudioOnly(action.proposeAudioOnly);
      } catch {
        // Ignore transient stats errors
      }
    }, 2000);

    return () => window.clearInterval(id);
  }, [blurEnabled, room, status]);

  // Apply or remove background blur processor when toggled
  useEffect(() => {
    const videoTrack = cameraTrack?.track;
    if (!(videoTrack instanceof LocalVideoTrack) || !supportsBlur) return;

    if (blurEnabled) {
      const processor = BackgroundBlur(10);
      void videoTrack.setProcessor(processor).catch(() => {
        setBlurEnabled(false);
      });
    } else {
      void videoTrack.stopProcessor().catch(() => {});
    }
  }, [blurEnabled, cameraTrack?.track, supportsBlur]);

  const resetHideTimer = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (!isCameraEnabled || minimised || chatOpen) return;

    hideTimerRef.current = window.setTimeout(() => {
      const focusedInside = controlsBarRef.current?.contains(
        document.activeElement,
      );
      if (!focusedInside) {
        setControlsVisible(false);
      }
    }, 4000);
  }, [chatOpen, isCameraEnabled, minimised]);

  useEffect(() => {
    resetHideTimer();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [resetHideTimer]);

  const handleToggleMic = useCallback(() => {
    const next = !isMicrophoneEnabled;
    void localParticipant.setMicrophoneEnabled(next).then(() => {
      setMediaAnnouncement(next ? strings.calls.micOn : strings.calls.micOff);
    });
  }, [isMicrophoneEnabled, localParticipant]);

  const handleToggleCamera = useCallback(() => {
    const next = !isCameraEnabled;
    void localParticipant.setCameraEnabled(next).then(() => {
      setMediaAnnouncement(next ? strings.calls.camOn : strings.calls.camOff);
    });
  }, [isCameraEnabled, localParticipant]);

  const activeScreenTrack = screenTracks.find(
    (t) =>
      isTrackReference(t) &&
      (t.publication.isSubscribed || t.participant.isLocal),
  );
  const someoneElseSharing = Boolean(
    activeScreenTrack && !activeScreenTrack.participant.isLocal,
  );

  const handleToggleScreenShare = useCallback(() => {
    if (!supportsScreenShare || someoneElseSharing) return;
    void localParticipant
      .setScreenShareEnabled(
        !isScreenShareEnabled,
        buildScreenShareOptions(videoShareMode ? 'video' : 'text', true),
      )
      .catch(() => {});
  }, [
    isScreenShareEnabled,
    localParticipant,
    someoneElseSharing,
    supportsScreenShare,
    videoShareMode,
  ]);

  const isLocalHandRaised = raisedHandQueue.some(
    (h) => h.identity === localParticipant.identity,
  );

  const handleToggleRaiseHand = useCallback(() => {
    const next = !isLocalHandRaised;
    const raisedAt = Date.now();
    setRaisedHandQueue((prev) =>
      upsertRaisedHand(
        prev,
        {
          identity: localParticipant.identity,
          name: localParticipant.name || currentUserName,
          raisedAt,
        },
        next,
      ),
    );
    const bytes = new TextEncoder().encode(
      JSON.stringify({ type: 'raise_hand', raised: next, raisedAt }),
    );
    void localParticipant.publishData(bytes, { reliable: true }).catch(() => {});
  }, [currentUserName, isLocalHandRaised, localParticipant]);

  const handleSendReaction = useCallback(
    (emoji: string) => {
      const id = `${Date.now()}-${Math.random()}`;
      setReactions((prev) => [
        ...prev.slice(-4),
        { id, senderName: strings.calls.youLabel, emoji },
      ]);
      window.setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== id));
      }, 3000);
      const bytes = new TextEncoder().encode(
        JSON.stringify({ type: 'reaction', id, emoji }),
      );
      void localParticipant
        .publishData(bytes, { reliable: true })
        .catch(() => {});
    },
    [localParticipant],
  );

  const handleSendMeetingChat = useCallback(
    (body: string) => {
      const item: MeetingChatItem = {
        id: crypto.randomUUID(),
        senderIdentity: localParticipant.identity,
        senderName: localParticipant.name || currentUserName,
        body,
        createdAt: new Date().toISOString(),
      };
      setMeetingMessages((prev) => [...prev, item]);
      pushBubble(item.id, strings.calls.youLabel, body);
      const bytes = new TextEncoder().encode(
        JSON.stringify({ type: 'meeting_chat', ...item }),
      );
      void localParticipant
        .publishData(bytes, { reliable: true })
        .catch(() => {});
    },
    [currentUserName, localParticipant, pushBubble],
  );

  const handleEnd = useCallback(() => {
    void room.disconnect(true);
    onEnd();
  }, [onEnd, room]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        handleToggleMic();
      } else if (key === 'v') {
        e.preventDefault();
        handleToggleCamera();
      } else if (key === 's') {
        e.preventDefault();
        handleToggleScreenShare();
      } else if (key === 'h') {
        e.preventDefault();
        handleToggleRaiseHand();
      } else if (key === 'c') {
        e.preventDefault();
        setChatOpen((prev) => {
          const next = !prev;
          if (next) {
            setUnreadChatCount(0);
            setPeopleOpen(false);
          }
          return next;
        });
      } else if (e.key === 'Escape' && !minimised) {
        e.preventDefault();
        onMinimiseChange(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleToggleCamera,
    handleToggleMic,
    handleToggleRaiseHand,
    handleToggleScreenShare,
    minimised,
    onMinimiseChange,
  ]);

  const durationText =
    !isMeetingCall && !hasRemoteParticipant
      ? strings.calls.calling
      : `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(elapsedSec % 60).padStart(2, '0')}`;
  const remoteParticipants = participants.filter((p) => !p.isLocal);
  const localCameraTrack = cameraTracks.find((t) => t.participant.isLocal);
  const effectiveLayout = resolveEffectiveLayout(
    layoutMode,
    participants.length,
    Boolean(activeScreenTrack),
  );
  const gridPageSize = getGridPageSize(isMobile);
  const { pageItems: pagedParticipants, totalPages, safePage } = paginateItems(
    participants,
    gridPage,
    gridPageSize,
  );
  const featuredParticipant =
    participants.find((p) => p.identity === pinnedIdentity) ??
    participants.find((p) => p.identity === debouncedSpeakerId) ??
    remoteParticipants[0] ??
    localParticipant;
  const raisedSet = new Set(raisedHandQueue.map((h) => h.identity));

  if (minimised) {
    return (
      <>
        <RoomAudioRenderer />
        <div
          role="region"
          aria-label={strings.calls.returnToCall}
          className="fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-3 border-b-2 border-[var(--color-green)] bg-[var(--color-ink)] px-4 py-2 text-white shadow-lg"
          style={{ paddingTop: 'max(8px, env(safe-area-inset-top))' }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[var(--color-green)]"
            />
            <Avatar
              src={call.peerAvatarUrl}
              name={call.peerName}
              size="sm"
              online
            />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold">
                {call.peerName}
              </p>
              <p className="text-[12px] tabular-nums text-[var(--color-stage-muted)]">
                {status === 'reconnecting'
                  ? strings.calls.reconnecting
                  : durationText}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onMinimiseChange(false)}
              aria-label={strings.calls.returnToCall}
              className="flex h-10 items-center gap-1.5 rounded-full bg-[var(--color-stage-surface)] px-3 text-[13px] font-medium"
            >
              <Maximize2 className="h-4 w-4" />
              <span className="hidden sm:inline">{strings.calls.returnToCall}</span>
            </button>
            <button
              type="button"
              onClick={handleEnd}
              aria-label={strings.calls.endCall}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-red)]"
            >
              <PhoneOff className="h-4 w-4" />
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <div
      onMouseMove={resetHideTimer}
      onTouchStart={resetHideTimer}
      className={`fixed inset-0 z-50 flex h-[100dvh] w-full flex-col bg-[var(--color-ink)] text-white ${
        status === 'active' ? 'border-t-4 border-[var(--color-green)]' : ''
      }`}
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <RoomAudioRenderer />
      <div className="sr-only" aria-live="polite">
        {mediaAnnouncement}
      </div>

      {/* Top bar */}
      <header className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          {status === 'active' ? (
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[var(--color-green)]"
            />
          ) : null}
          <span className="text-[17px] font-semibold">{call.peerName}</span>
          <span className="rounded-full bg-[var(--color-stage-surface)] px-2.5 py-0.5 text-[13px] tabular-nums text-[var(--color-stage-muted)]">
            {status === 'outgoing'
              ? strings.calls.calling
              : status === 'connecting'
                ? strings.calls.connecting
                : status === 'reconnecting'
                  ? strings.calls.reconnecting
                  : durationText}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!canPlaybackAudio ? (
            <button
              type="button"
              onClick={() =>
                void room.startAudio().then(() => {
                  setCanPlaybackAudio(room.canPlaybackAudio);
                })
              }
              className="flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--color-cobalt)] px-4 py-2 text-[14px] font-medium"
            >
              <Volume2 className="h-4 w-4" />
              <span>{strings.calls.tapToHearAudio}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => onMinimiseChange(true)}
            aria-label={strings.calls.minimise}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-stage-surface)]"
          >
            <Minimize2 className="h-5 w-5" />
          </button>
        </div>
      </header>

      {weakConnection ? (
        <div className="mx-4 mb-2 rounded-[14px] bg-[var(--color-stage-surface)] px-4 py-2 text-center text-[14px] text-[var(--color-stage-text)]">
          {strings.calls.weakConnection}
        </div>
      ) : null}

      {proposeAudioOnly && isCameraEnabled ? (
        <div className="mx-4 mb-2 flex items-center justify-between gap-3 rounded-[14px] bg-[var(--color-stage-surface)] px-4 py-2 text-[14px] text-white">
          <span>Connection is poor — continue with audio only?</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setProposeAudioOnly(false);
                void localParticipant.setCameraEnabled(false);
              }}
              className="rounded-full bg-[var(--color-cobalt)] px-3 py-1 text-[13px] font-semibold text-white"
            >
              Audio only
            </button>
            <button
              type="button"
              onClick={() => setProposeAudioOnly(false)}
              className="text-[13px] text-[var(--color-stage-muted)]"
            >
              {strings.common.cancel}
            </button>
          </div>
        </div>
      ) : null}

      {unmutePrompt ? (
        <div className="mx-4 mb-2 flex items-center justify-between gap-3 rounded-[14px] bg-[var(--color-cobalt)] px-4 py-2 text-[14px] text-white">
          <span>{strings.calls.hostAskedUnmute}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setUnmutePrompt(false);
                void localParticipant.setMicrophoneEnabled(true);
              }}
              className="rounded-full bg-white px-3 py-1 text-[13px] font-semibold text-[var(--color-cobalt)]"
            >
              {strings.calls.micOff}
            </button>
            <button
              type="button"
              onClick={() => setUnmutePrompt(false)}
              className="text-[13px] text-white/80"
            >
              {strings.common.cancel}
            </button>
          </div>
        </div>
      ) : null}

      {/* Main stage + optional in-call chat drawer */}
      <main className="relative flex min-h-0 flex-1 gap-3 px-4 pb-2">
        <div className="relative flex min-h-0 flex-1">
          {effectiveLayout === 'screenshare' && activeScreenTrack ? (
            <div className="flex h-full w-full flex-col gap-3 lg:flex-row">
              <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] bg-[#0b1020]">
                <div className="bg-[var(--color-stage-surface)] px-3 py-2 text-[13px]">
                  {strings.calls.someoneSharing(
                    activeScreenTrack.participant.isLocal
                      ? strings.calls.youLabel
                      : activeScreenTrack.participant.name ||
                          activeScreenTrack.participant.identity,
                  )}
                </div>
                <VideoTrack
                  trackRef={activeScreenTrack}
                  playsInline
                  className="h-full w-full flex-1 object-contain"
                />
              </div>

              <div className="flex h-28 shrink-0 gap-2 overflow-x-auto lg:h-full lg:w-60 lg:flex-col lg:overflow-y-auto">
                {remoteParticipants.map((p) => {
                  const track = cameraTracks.find(
                    (t) => t.participant.sid === p.sid,
                  );
                  return (
                    <div key={p.sid} className="h-full w-36 shrink-0 lg:h-36 lg:w-full">
                      <VoiceGlowTile
                        name={p.name || p.identity}
                        avatarUrl={null}
                        participant={p}
                        trackRef={track}
                        handRaised={raisedSet.has(p.identity)}
                      />
                    </div>
                  );
                })}
                <div className="h-full w-36 shrink-0 lg:h-36 lg:w-full">
                  <VoiceGlowTile
                    name={strings.calls.youLabel}
                    avatarUrl={null}
                    participant={localParticipant}
                    trackRef={localCameraTrack}
                    isLocal
                    handRaised={isLocalHandRaised}
                  />
                </div>
              </div>
            </div>
          ) : effectiveLayout === 'speaker' ? (
            <div className="relative h-full w-full">
              <VoiceGlowTile
                name={
                  featuredParticipant.isLocal
                    ? strings.calls.youLabel
                    : featuredParticipant.name ||
                      featuredParticipant.identity ||
                      call.peerName
                }
                avatarUrl={
                  featuredParticipant.isLocal ? null : call.peerAvatarUrl
                }
                participant={featuredParticipant}
                trackRef={cameraTracks.find(
                  (t) => t.participant.sid === featuredParticipant.sid,
                )}
                isLocal={featuredParticipant.isLocal}
                handRaised={raisedSet.has(featuredParticipant.identity)}
              />
              {isCameraEnabled && !featuredParticipant.isLocal ? (
                <div className="absolute bottom-3 end-3 h-36 w-28 overflow-hidden rounded-[14px] shadow-xl sm:h-40 sm:w-56">
                  <VoiceGlowTile
                    name={strings.calls.youLabel}
                    avatarUrl={null}
                    participant={localParticipant}
                    trackRef={localCameraTrack}
                    isLocal
                    handRaised={isLocalHandRaised}
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex h-full w-full flex-col gap-2">
              <div
                className={`grid min-h-0 flex-1 gap-2 ${getGroupGridClass(
                  pagedParticipants.length,
                )}`}
              >
                {pagedParticipants.map((p) => {
                  const track = cameraTracks.find(
                    (t) => t.participant.sid === p.sid,
                  );
                  return (
                    <VoiceGlowTile
                      key={p.sid}
                      name={
                        p.isLocal ? strings.calls.youLabel : p.name || p.identity
                      }
                      avatarUrl={null}
                      participant={p}
                      trackRef={track}
                      isLocal={p.isLocal}
                      handRaised={raisedSet.has(p.identity)}
                    />
                  );
                })}
              </div>

              {totalPages > 1 ? (
                <div className="flex items-center justify-center gap-3 py-1 text-[13px]">
                  <button
                    type="button"
                    disabled={safePage === 0}
                    onClick={() => setGridPage((p) => Math.max(0, p - 1))}
                    aria-label="Previous page"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-stage-surface)] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="tabular-nums text-[var(--color-stage-muted)]">
                    {safePage + 1} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages - 1}
                    onClick={() =>
                      setGridPage((p) => Math.min(totalPages - 1, p + 1))
                    }
                    aria-label="Next page"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-stage-surface)] disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
            </div>
          )}

          {/* Floating reactions */}
          {reactions.length > 0 ? (
            <div className="pointer-events-none absolute top-3 end-3 z-20 flex flex-col items-end gap-1">
              {reactions.map((r) => (
                <div
                  key={r.id}
                  className="rounded-full bg-black/65 px-3 py-1 text-[14px] text-white backdrop-blur-sm"
                >
                  <span>{r.emoji}</span>{' '}
                  <span className="text-[12px] text-[var(--color-stage-muted)]">
                    {r.senderName}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {/* Floating message bubbles over video / shared screen */}
          {floatingBubbles.length > 0 ? (
            <div
              aria-live="polite"
              className="pointer-events-none absolute bottom-3 start-3 z-20 flex max-w-[80%] flex-col gap-1.5 sm:max-w-sm"
            >
              {floatingBubbles.map((b) => (
                <div
                  key={b.id}
                  className="rounded-[18px] bg-black/70 px-3.5 py-2 text-[14px] text-white backdrop-blur-sm"
                >
                  <span className="font-semibold text-[var(--color-mango)]">
                    {b.senderName}:{' '}
                  </span>
                  <span>{b.body}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {/* Desktop in-call chat side drawer (conversation or meeting chat) */}
        {chatOpen ? (
          <div className="hidden lg:flex lg:w-80 lg:flex-col lg:overflow-hidden lg:rounded-[14px] lg:bg-[var(--color-bg)] lg:text-[var(--color-text)]">
            <div className="min-h-0 flex-1">
              {conversation ? (
                <ConversationView
                  conversation={conversation}
                  currentUserId={currentUserId}
                  currentUserName={currentUserName}
                  onlineUsers={onlineUsers}
                />
              ) : (
                <MeetingChatPanel
                  messages={meetingMessages}
                  localIdentity={localParticipant.identity}
                  onSend={handleSendMeetingChat}
                  onClose={() => setChatOpen(false)}
                />
              )}
            </div>
          </div>
        ) : null}

        {/* People panel (PC drawer or mobile overlay) */}
        {peopleOpen ? (
          <div className="fixed inset-0 z-50 flex flex-col lg:static lg:z-auto lg:w-80 lg:overflow-hidden lg:rounded-[14px]">
            <MeetingPeoplePanel
              meetingId={
                call.roomName.startsWith('meet-') ? call.callId : null
              }
              isHost={!currentUserId.startsWith('guest-')}
              participants={participants}
              raisedHands={raisedHandQueue}
              pinnedIdentity={pinnedIdentity}
              onTogglePin={(id) =>
                setPinnedIdentity((prev) => (prev === id ? null : id))
              }
              onEndForEveryone={() => {
                void invokeAuthedApi('host-action', {
                  action: 'endForEveryone',
                  meetingId: call.callId,
                }).finally(handleEnd);
              }}
              onClose={() => setPeopleOpen(false)}
            />
          </div>
        ) : null}
      </main>

      {/* Mobile quick-reply input bar (slides above keyboard while stream stays fixed) */}
      {chatOpen ? (
        <form
          onSubmit={(e) => {
            if (conversation) {
              void handleSendQuickReply(e);
            } else {
              e.preventDefault();
              const text = quickReply.trim();
              if (!text) return;
              setQuickReply('');
              handleSendMeetingChat(text);
            }
          }}
          className="fixed inset-x-4 z-50 flex items-center gap-2 rounded-full bg-[var(--color-stage-surface)] p-1.5 shadow-xl transition-[bottom] duration-150 ease-out lg:hidden"
          style={{
            bottom:
              keyboardOffset > 0
                ? `${keyboardOffset + 12}px`
                : 'calc(84px + env(safe-area-inset-bottom))',
          }}
        >
          <input
            type="text"
            value={quickReply}
            onChange={(e) => setQuickReply(e.target.value)}
            placeholder={strings.chat.messagePlaceholder}
            autoFocus
            className="min-h-[40px] flex-1 bg-transparent px-3 text-[16px] text-white placeholder:text-[var(--color-stage-muted)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!quickReply.trim() || sendingQuickReply}
            aria-label={strings.chat.send}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-cobalt)] text-white disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setChatOpen(false)}
            aria-label={strings.common.cancel}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-stage-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </form>
      ) : null}

      {/* Controls bar: Microphone, Camera, Share screen, Raise hand, Chat, People, More, Leave */}
      <footer
        ref={controlsBarRef}
        className={`flex justify-center px-4 py-4 transition-opacity duration-200 ${
          controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={handleToggleMic}
            aria-label={
              isMicrophoneEnabled ? strings.calls.micOn : strings.calls.micOff
            }
            className={`flex h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium ${
              isMicrophoneEnabled
                ? 'bg-[var(--color-stage-surface)]'
                : 'bg-[#3b4466]'
            }`}
          >
            {isMicrophoneEnabled ? (
              <Mic className="h-5 w-5" />
            ) : (
              <MicOff className="h-5 w-5" />
            )}
            <span className="hidden lg:inline">
              {isMicrophoneEnabled ? strings.calls.micOn : strings.calls.micOff}
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleCamera}
            aria-label={
              isCameraEnabled ? strings.calls.camOn : strings.calls.camOff
            }
            className={`flex h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium ${
              isCameraEnabled
                ? 'bg-[var(--color-stage-surface)]'
                : 'bg-[#3b4466]'
            }`}
          >
            {isCameraEnabled ? (
              <Video className="h-5 w-5" />
            ) : (
              <VideoOff className="h-5 w-5" />
            )}
            <span className="hidden lg:inline">
              {isCameraEnabled ? strings.calls.camOn : strings.calls.camOff}
            </span>
          </button>

          {supportsScreenShare ? (
            <button
              type="button"
              onClick={handleToggleScreenShare}
              disabled={someoneElseSharing}
              aria-label={
                isScreenShareEnabled
                  ? strings.calls.shareStop
                  : strings.calls.shareStart
              }
              className={`flex h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium disabled:opacity-45 ${
                isScreenShareEnabled
                  ? 'bg-[var(--color-cobalt)]'
                  : 'bg-[var(--color-stage-surface)]'
              }`}
            >
              {isScreenShareEnabled ? (
                <MonitorOff className="h-5 w-5" />
              ) : (
                <Monitor className="h-5 w-5" />
              )}
              <span className="hidden lg:inline">
                {isScreenShareEnabled
                  ? strings.calls.shareStop
                  : strings.calls.shareStart}
              </span>
            </button>
          ) : null}

          {/* Raise hand (PC bar; inside More on iPhone) */}
          <button
            type="button"
            onClick={handleToggleRaiseHand}
            aria-label={
              isLocalHandRaised
                ? strings.calls.lowerHand
                : strings.calls.raiseHand
            }
            className={`hidden h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium sm:inline-flex ${
              isLocalHandRaised
                ? 'bg-[var(--color-cobalt)]'
                : 'bg-[var(--color-stage-surface)]'
            }`}
          >
            <Hand className="h-5 w-5" />
            <span className="hidden lg:inline">{strings.calls.raiseHand}</span>
          </button>

          {/* Chat (PC bar; inside More on iPhone) */}
          <button
            type="button"
            onClick={() => {
              setChatOpen((prev) => {
                const next = !prev;
                if (next) {
                  setUnreadChatCount(0);
                  setPeopleOpen(false);
                }
                return next;
              });
            }}
            aria-label={strings.calls.chatButton}
            className={`relative hidden h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium sm:inline-flex ${
              chatOpen
                ? 'bg-[var(--color-cobalt)]'
                : 'bg-[var(--color-stage-surface)]'
            }`}
          >
            <MessageSquare className="h-5 w-5" />
            <span className="hidden lg:inline">{strings.calls.chatButton}</span>
            {unreadChatCount > 0 ? (
              <span className="absolute -top-1 -end-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--color-cobalt)] px-1 text-[11px] font-semibold text-white">
                {unreadChatCount}
              </span>
            ) : null}
          </button>

          {/* People (PC bar; inside More on iPhone) */}
          <button
            type="button"
            onClick={() => {
              setPeopleOpen((prev) => {
                const next = !prev;
                if (next) setChatOpen(false);
                return next;
              });
            }}
            aria-label={strings.calls.peopleButton}
            className={`hidden h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium sm:inline-flex ${
              peopleOpen
                ? 'bg-[var(--color-cobalt)]'
                : 'bg-[var(--color-stage-surface)]'
            }`}
          >
            <Users className="h-5 w-5" />
            <span className="hidden lg:inline">{strings.calls.peopleButton}</span>
          </button>

          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label={strings.calls.moreButton}
                className="flex h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full bg-[var(--color-stage-surface)] px-4 text-[15px] font-medium"
              >
                <MoreHorizontal className="h-5 w-5" />
                <span className="hidden lg:inline">
                  {strings.calls.moreButton}
                </span>
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                sideOffset={8}
                className="z-50 min-w-[240px] rounded-[14px] bg-[var(--color-surface)] p-2 text-[var(--color-text)] shadow-xl"
              >
                {/* Reactions row */}
                <div className="mb-1 flex items-center justify-around rounded-[10px] bg-[var(--color-surface-subtle)] p-1.5">
                  {['👍', '👏', '❤️', '😂', '🎉'].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => handleSendReaction(emoji)}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[18px] hover:bg-[var(--color-surface)]"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                {/* Layout switcher */}
                <div className="mb-1 grid grid-cols-3 gap-1 rounded-[10px] bg-[var(--color-surface-subtle)] p-1">
                  {(['auto', 'grid', 'speaker'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setLayoutMode(mode)}
                      className={`min-h-[36px] rounded-[8px] text-[12px] font-medium ${
                        layoutMode === mode
                          ? 'bg-[var(--color-cobalt)] text-white'
                          : 'text-[var(--color-text)]'
                      }`}
                    >
                      {mode === 'auto'
                        ? strings.calls.layoutAuto
                        : mode === 'grid'
                          ? strings.calls.layoutGrid
                          : strings.calls.layoutSpeaker}
                    </button>
                  ))}
                </div>

                <DropdownMenu.Item
                  onSelect={handleToggleRaiseHand}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-[15px] outline-none hover:bg-[var(--color-surface-subtle)] sm:hidden"
                >
                  <Hand className="h-4 w-4 text-[var(--color-cobalt)]" />
                  <span>
                    {isLocalHandRaised
                      ? strings.calls.lowerHand
                      : strings.calls.raiseHand}
                  </span>
                </DropdownMenu.Item>

                <DropdownMenu.Item
                  onSelect={() => {
                    setChatOpen((prev) => !prev);
                    setUnreadChatCount(0);
                    setPeopleOpen(false);
                  }}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-[15px] outline-none hover:bg-[var(--color-surface-subtle)] sm:hidden"
                >
                  <MessageSquare className="h-4 w-4 text-[var(--color-cobalt)]" />
                  <span>{strings.calls.chatButton}</span>
                </DropdownMenu.Item>

                <DropdownMenu.Item
                  onSelect={() => {
                    setPeopleOpen((prev) => !prev);
                    setChatOpen(false);
                  }}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-[15px] outline-none hover:bg-[var(--color-surface-subtle)] sm:hidden"
                >
                  <Users className="h-4 w-4 text-[var(--color-cobalt)]" />
                  <span>{strings.calls.peopleButton}</span>
                </DropdownMenu.Item>

                {supportsBlur && isCameraEnabled ? (
                  <DropdownMenu.Item
                    onSelect={() => setBlurEnabled((prev) => !prev)}
                    className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2.5 rounded-[10px] px-3 text-[15px] outline-none hover:bg-[var(--color-surface-subtle)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Sparkles className="h-4 w-4 text-[var(--color-cobalt)]" />
                      <span>{strings.calls.backgroundBlur}</span>
                    </span>
                    <span className="text-[13px] text-[var(--color-text-muted)]">
                      {blurEnabled ? 'On' : 'Off'}
                    </span>
                  </DropdownMenu.Item>
                ) : null}

                {supportsScreenShare ? (
                  <DropdownMenu.Item
                    onSelect={() => setVideoShareMode((prev) => !prev)}
                    className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2.5 rounded-[10px] px-3 text-[15px] outline-none hover:bg-[var(--color-surface-subtle)]"
                  >
                    <span className="text-[14px]">{strings.calls.shareVideoMode}</span>
                    <span className="text-[13px] text-[var(--color-text-muted)]">
                      {videoShareMode ? 'On' : 'Off'}
                    </span>
                  </DropdownMenu.Item>
                ) : null}

                {typeof document !== 'undefined' &&
                document.pictureInPictureEnabled ? (
                  <DropdownMenu.Item
                    onSelect={() => {
                      const video = document.querySelector('video');
                      if (video && 'requestPictureInPicture' in video) {
                        void video.requestPictureInPicture().catch(() => {});
                      }
                    }}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-[15px] outline-none hover:bg-[var(--color-surface-subtle)]"
                  >
                    <PictureInPicture2 className="h-4 w-4 text-[var(--color-cobalt)]" />
                    <span>{strings.calls.pipLabel}</span>
                  </DropdownMenu.Item>
                ) : null}

                {typeof document !== 'undefined' &&
                document.fullscreenEnabled ? (
                  <DropdownMenu.Item
                    onSelect={() => {
                      if (document.fullscreenElement) {
                        void document.exitFullscreen().catch(() => {});
                      } else {
                        void document.documentElement
                          .requestFullscreen()
                          .catch(() => {});
                      }
                    }}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-[15px] outline-none hover:bg-[var(--color-surface-subtle)]"
                  >
                    <Maximize className="h-4 w-4 text-[var(--color-cobalt)]" />
                    <span>{strings.calls.fullscreenLabel}</span>
                  </DropdownMenu.Item>
                ) : null}

                <DropdownMenu.Item
                  onSelect={() => setDetailsOpen(true)}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-[15px] outline-none hover:bg-[var(--color-surface-subtle)]"
                >
                  <Activity className="h-4 w-4 text-[var(--color-cobalt)]" />
                  <span>{strings.calls.connectionDetails}</span>
                </DropdownMenu.Item>

                {supportsAudioOutputSwitch && audioOutputs.length > 1 ? (
                  <div className="mt-1 border-t border-[var(--color-surface-subtle)] pt-1">
                    <select
                      value={selectedOutputId}
                      onChange={(e) => {
                        setSelectedOutputId(e.target.value);
                        void room
                          .switchActiveDevice('audiooutput', e.target.value)
                          .catch(() => {});
                      }}
                      aria-label={strings.calls.preCallSpeakerLabel}
                      className="min-h-[44px] w-full rounded-[10px] bg-[var(--color-surface-subtle)] px-2 text-[14px]"
                    >
                      {audioOutputs.map((d) => (
                        <option key={d.deviceId} value={d.deviceId}>
                          {d.label || strings.calls.preCallSpeakerLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          <button
            type="button"
            onClick={handleEnd}
            aria-label={strings.calls.endCall}
            className="flex h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full bg-[var(--color-red)] px-5 text-[15px] font-medium text-white"
          >
            <PhoneOff className="h-5 w-5" />
            <span className="hidden lg:inline">{strings.calls.endCall}</span>
          </button>
        </div>
      </footer>

      <ConnectionDetailsPanel
        open={detailsOpen}
        room={room}
        onClose={() => setDetailsOpen(false)}
      />
    </div>
  );
}

interface VoiceGlowTileProps {
  name: string;
  avatarUrl: string | null;
  participant: Participant | undefined;
  trackRef: ReturnType<typeof useTracks>[number] | undefined;
  isLocal?: boolean;
  handRaised?: boolean;
}

function VoiceGlowTile({
  name,
  avatarUrl,
  participant,
  trackRef,
  isLocal = false,
  handRaised = false,
}: VoiceGlowTileProps) {
  const tileRef = useRef<HTMLDivElement | null>(null);

  // Update Mango voice glow via CSS variable in rAF loop so tiles never re-render on speech frames
  useEffect(() => {
    const el = tileRef.current;
    if (!el || !participant) return;

    let rafId = 0;
    const tick = () => {
      const speaking = participant.isSpeaking;
      const spread = speaking
        ? Math.round(12 + (participant.audioLevel ?? 0) * 28)
        : 0;
      el.style.boxShadow = speaking
        ? `0 0 0 3px var(--color-mango), 0 0 ${spread}px rgba(255, 180, 46, 0.55)`
        : 'none';
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [participant]);

  return (
    <div
      ref={tileRef}
      className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[14px] bg-[var(--color-stage-surface)] transition-[box-shadow] duration-150 ease-out"
    >
      {trackRef && isTrackReference(trackRef) && !trackRef.publication.isMuted ? (
        <VideoTrack
          trackRef={trackRef}
          playsInline
          muted={isLocal}
          className={`h-full w-full object-cover ${
            isLocal ? '-scale-x-100' : ''
          }`}
        />
      ) : (
        <Avatar src={avatarUrl} name={name} size="lg" />
      )}

      {handRaised ? (
        <span
          aria-label={strings.calls.raiseHand}
          className="absolute top-2 end-2 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-cobalt)] text-white shadow"
        >
          <Hand className="h-4 w-4" aria-hidden="true" />
        </span>
      ) : null}

      <div className="absolute bottom-2 start-2 flex items-center gap-1.5">
        <span className="rounded-full bg-black/55 px-2.5 py-0.5 text-[13px] text-white">
          {name}
        </span>
        {!isLocal && participant ? (
          <SignalIndicator quality={participant.connectionQuality} />
        ) : null}
      </div>
    </div>
  );
}
