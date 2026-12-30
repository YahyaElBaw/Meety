import { describe, expect, it } from 'vitest';
import {
  callReducer,
  canTransition,
  INITIAL_CALL_STATE,
  type ActiveCallInfo,
} from './callStateMachine';

const SAMPLE_CALL: ActiveCallInfo = {
  callId: 'call-1',
  conversationId: 'conv-1',
  roomName: 'meety-room-1',
  callType: 'video',
  peerId: 'user-2',
  peerName: 'Lina',
  peerAvatarUrl: null,
};

describe('callStateMachine', () => {
  it('follows valid outgoing -> connecting -> active <-> reconnecting -> ended -> idle flow', () => {
    let state = callReducer(INITIAL_CALL_STATE, {
      type: 'START_OUTGOING',
      call: SAMPLE_CALL,
    });
    expect(state.status).toBe('outgoing');

    state = callReducer(state, { type: 'CONNECT' });
    expect(state.status).toBe('connecting');

    state = callReducer(state, { type: 'CONNECTED' });
    expect(state.status).toBe('active');

    state = callReducer(state, { type: 'SET_MINIMISED', minimised: true });
    expect(state.minimised).toBe(true);

    state = callReducer(state, { type: 'RECONNECTING' });
    expect(state.status).toBe('reconnecting');

    state = callReducer(state, { type: 'RECONNECTED' });
    expect(state.status).toBe('active');

    state = callReducer(state, { type: 'END', reason: 'ended' });
    expect(state.status).toBe('ended');
    expect(state.minimised).toBe(false);

    state = callReducer(state, { type: 'RESET' });
    expect(state).toEqual(INITIAL_CALL_STATE);
  });

  it('rejects invalid state transitions', () => {
    expect(canTransition('idle', 'active')).toBe(false);
    expect(canTransition('ended', 'active')).toBe(false);

    const stillIdle = callReducer(INITIAL_CALL_STATE, { type: 'CONNECTED' });
    expect(stillIdle.status).toBe('idle');

    const incoming = callReducer(INITIAL_CALL_STATE, {
      type: 'RECEIVE_INCOMING',
      call: SAMPLE_CALL,
    });
    // Cannot start outgoing while incoming
    const ignored = callReducer(incoming, {
      type: 'START_OUTGOING',
      call: SAMPLE_CALL,
    });
    expect(ignored.status).toBe('incoming');
  });
});
