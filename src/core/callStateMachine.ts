export type CallStatus =
  | 'idle'
  | 'outgoing'
  | 'incoming'
  | 'connecting'
  | 'active'
  | 'reconnecting'
  | 'ended';

export type CallType = 'audio' | 'video';

export interface ActiveCallInfo {
  callId: string;
  conversationId: string;
  roomName: string;
  callType: CallType;
  peerId: string;
  peerName: string;
  peerAvatarUrl: string | null;
}

export interface CallMachineState {
  status: CallStatus;
  call: ActiveCallInfo | null;
  minimised: boolean;
  endReason: string | null;
}

export type CallEvent =
  | { type: 'START_OUTGOING'; call: ActiveCallInfo }
  | { type: 'RECEIVE_INCOMING'; call: ActiveCallInfo }
  | { type: 'CONNECT' }
  | { type: 'CONNECTED' }
  | { type: 'RECONNECTING' }
  | { type: 'RECONNECTED' }
  | { type: 'END'; reason?: string }
  | { type: 'RESET' }
  | { type: 'SET_MINIMISED'; minimised: boolean };

export const INITIAL_CALL_STATE: CallMachineState = {
  status: 'idle',
  call: null,
  minimised: false,
  endReason: null,
};

const VALID_TRANSITIONS: Record<CallStatus, CallStatus[]> = {
  idle: ['outgoing', 'incoming', 'connecting'],
  outgoing: ['connecting', 'ended'],
  incoming: ['connecting', 'ended'],
  connecting: ['active', 'reconnecting', 'ended'],
  active: ['reconnecting', 'ended'],
  reconnecting: ['active', 'ended'],
  ended: ['idle'],
};

export function canTransition(from: CallStatus, to: CallStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

export function callReducer(
  state: CallMachineState,
  event: CallEvent,
): CallMachineState {
  switch (event.type) {
    case 'START_OUTGOING': {
      if (!canTransition(state.status, 'outgoing')) return state;
      return {
        status: 'outgoing',
        call: event.call,
        minimised: false,
        endReason: null,
      };
    }

    case 'RECEIVE_INCOMING': {
      if (!canTransition(state.status, 'incoming')) return state;
      return {
        status: 'incoming',
        call: event.call,
        minimised: false,
        endReason: null,
      };
    }

    case 'CONNECT': {
      if (!canTransition(state.status, 'connecting')) return state;
      return {
        ...state,
        status: 'connecting',
      };
    }

    case 'CONNECTED': {
      if (!canTransition(state.status, 'active')) return state;
      return {
        ...state,
        status: 'active',
      };
    }

    case 'RECONNECTING': {
      if (!canTransition(state.status, 'reconnecting')) return state;
      return {
        ...state,
        status: 'reconnecting',
      };
    }

    case 'RECONNECTED': {
      if (state.status !== 'reconnecting') return state;
      return {
        ...state,
        status: 'active',
      };
    }

    case 'END': {
      if (!canTransition(state.status, 'ended')) return state;
      return {
        ...state,
        status: 'ended',
        minimised: false,
        endReason: event.reason ?? null,
      };
    }

    case 'RESET': {
      if (state.status === 'idle') return state;
      if (!canTransition(state.status, 'idle')) return state;
      return INITIAL_CALL_STATE;
    }

    case 'SET_MINIMISED': {
      if (state.status !== 'active' && state.status !== 'reconnecting') {
        return state;
      }
      return {
        ...state,
        minimised: event.minimised,
      };
    }
  }
}
