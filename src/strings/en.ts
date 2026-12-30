import { APP_NAME } from '../core/config';

export const strings = {
  appName: APP_NAME,
  phase0: {
    title: `${APP_NAME} call test`,
    subtitle: 'Phase 0 prototype — join a room to test audio, video, and screen sharing.',
    roomLabel: 'Room name',
    roomPlaceholder: 'test-room',
    nameLabel: 'Your name',
    namePlaceholder: 'Alex',
    passwordLabel: 'Test password',
    passwordPlaceholder: 'Enter the Phase 0 test password',
    joinButton: 'Join room',
    joiningButton: 'Joining…',
    leaveButton: 'End',
    missingConfigTitle: 'Setup required',
    missingConfigBody:
      'Add the public environment variables to .env before joining a call:',
    connectionErrorFallback: 'Could not connect to the call. Check your connection and try again.',
    mediaBlockedMic:
      'Your microphone is blocked. Allow it in the browser site settings, then try again.',
    mediaBlockedCam:
      'Your camera is blocked. Allow it in the browser site settings, then try again.',
    tapToHearAudio: 'Tap to hear the call',
    micOn: 'Mute',
    micOff: 'Unmute',
    camOn: 'Camera off',
    camOff: 'Camera on',
    shareStart: 'Share',
    shareStop: 'Stop sharing',
    shareUnsupported: 'Screen sharing is not available on this browser.',
    shareVideoMode: 'Optimise for video (30 fps)',
    shareAlreadyActive: 'Someone else is already sharing their screen.',
    someoneSharing: (name: string) => `${name} is sharing their screen`,
    youLabel: 'You',
    waitingForOthers: 'Waiting for another person to join…',
    reconnecting: 'Reconnecting…',
    connectedCount: (count: number) =>
      count === 1 ? '1 person in room' : `${count} people in room`,
    speakerLabel: 'Speaker',
    wakeLockActive: 'Screen awake',
  },
} as const;
