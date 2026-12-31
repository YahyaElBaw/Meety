export type MeetingRole = 'host' | 'cohost' | 'participant';
export type MeetingParticipantStatus =
  | 'invited'
  | 'waiting'
  | 'admitted'
  | 'rejected'
  | 'removed'
  | 'left';

export function canRunHostAction(role: MeetingRole | null | undefined): boolean {
  return role === 'host' || role === 'cohost';
}

export function canIssueMeetingToken(params: {
  meetingStatus: 'scheduled' | 'live' | 'ended' | 'cancelled';
  locked: boolean;
  lobbyEnabled: boolean;
  role: MeetingRole;
  participantStatus: MeetingParticipantStatus;
}): { allowed: boolean; reason?: string } {
  if (
    params.meetingStatus === 'ended' ||
    params.meetingStatus === 'cancelled'
  ) {
    return { allowed: false, reason: 'Meeting has ended.' };
  }

  if (
    params.participantStatus === 'removed' ||
    params.participantStatus === 'rejected'
  ) {
    return { allowed: false, reason: 'Participant is removed or refused.' };
  }

  if (params.role === 'host' || params.role === 'cohost') {
    return { allowed: true };
  }

  if (params.locked && params.participantStatus !== 'admitted') {
    return { allowed: false, reason: 'Meeting is locked.' };
  }

  if (params.lobbyEnabled && params.participantStatus !== 'admitted') {
    return { allowed: false, reason: 'Waiting for host admission.' };
  }

  return { allowed: true };
}
