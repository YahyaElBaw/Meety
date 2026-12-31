import { create } from 'zustand';
import {
  DEFAULT_MEDIA_PREFERENCES,
  type MediaQualityPreferences,
} from '../../core/media/types';
import {
  callReducer,
  INITIAL_CALL_STATE,
  type ActiveCallInfo,
  type CallMachineState,
  type CallType,
} from '../../core/callStateMachine';

export interface SelectedDevices {
  audioInputId?: string;
  videoInputId?: string;
  audioOutputId?: string;
}

export interface PreCallTarget {
  conversationId: string;
  peerId: string;
  peerName: string;
  peerAvatarUrl: string | null;
  callType: CallType;
}

interface CallStore extends CallMachineState {
  token: string | null;
  livekitUrl: string | null;
  devices: SelectedDevices;
  mediaPrefs: MediaQualityPreferences;
  preCallTarget: PreCallTarget | null;
  openPreCall: (target: PreCallTarget) => void;
  closePreCall: () => void;
  setMediaPrefs: (patch: Partial<MediaQualityPreferences>) => void;
  startOutgoing: (
    call: ActiveCallInfo,
    token: string,
    livekitUrl: string,
    devices: SelectedDevices,
  ) => void;
  receiveIncoming: (call: ActiveCallInfo) => void;
  beginConnecting: () => void;
  acceptIncoming: (token: string, livekitUrl: string) => void;
  markConnected: () => void;
  markReconnecting: () => void;
  markReconnected: () => void;
  endCall: (reason?: string) => void;
  resetCall: () => void;
  setMinimised: (minimised: boolean) => void;
  setDevices: (devices: SelectedDevices) => void;
}

export const useCallStore = create<CallStore>((set) => ({
  ...INITIAL_CALL_STATE,
  token: null,
  livekitUrl: null,
  devices: {},
  mediaPrefs: DEFAULT_MEDIA_PREFERENCES,
  preCallTarget: null,

  openPreCall: (target) => set({ preCallTarget: target }),
  closePreCall: () => set({ preCallTarget: null }),
  setMediaPrefs: (patch) =>
    set((state) => ({
      mediaPrefs: { ...state.mediaPrefs, ...patch },
    })),

  startOutgoing: (call, token, livekitUrl, devices) =>
    set((state) => ({
      ...callReducer(state, { type: 'START_OUTGOING', call }),
      token,
      livekitUrl,
      devices,
      preCallTarget: null,
    })),

  receiveIncoming: (call) =>
    set((state) => ({
      ...callReducer(state, { type: 'RECEIVE_INCOMING', call }),
    })),

  beginConnecting: () =>
    set((state) => callReducer(state, { type: 'CONNECT' })),

  acceptIncoming: (token, livekitUrl) =>
    set((state) => ({
      ...callReducer(state, { type: 'CONNECT' }),
      token,
      livekitUrl,
    })),

  markConnected: () =>
    set((state) => callReducer(state, { type: 'CONNECTED' })),

  markReconnecting: () =>
    set((state) => callReducer(state, { type: 'RECONNECTING' })),

  markReconnected: () =>
    set((state) => callReducer(state, { type: 'RECONNECTED' })),

  endCall: (reason) =>
    set((state) => ({
      ...callReducer(state, { type: 'END', reason }),
      token: null,
      livekitUrl: null,
    })),

  resetCall: () =>
    set((state) => ({
      ...callReducer(state, { type: 'RESET' }),
      token: null,
      livekitUrl: null,
    })),

  setMinimised: (minimised) =>
    set((state) => callReducer(state, { type: 'SET_MINIMISED', minimised })),

  setDevices: (devices) => set({ devices }),
}));
