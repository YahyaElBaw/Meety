import { Phone, PhoneOff, Volume2 } from 'lucide-react';
import { motion } from 'motion/react';
import type { ActiveCallInfo } from '../../core/callStateMachine';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';
import { useRingtone } from './useRingtone';

interface IncomingCallScreenProps {
  call: ActiveCallInfo;
  onAnswer: () => void;
  onDecline: () => void;
}

export function IncomingCallScreen({
  call,
  onAnswer,
  onDecline,
}: IncomingCallScreenProps) {
  const { blocked, unlockAndPlay } = useRingtone(call.callType, true);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${
        call.callType === 'video'
          ? strings.calls.incomingVideo
          : strings.calls.incomingAudio
      } from ${call.peerName}`}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[var(--color-ink)] px-6 py-12 text-white"
      style={{
        paddingTop: 'max(48px, env(safe-area-inset-top))',
        paddingBottom: 'max(48px, env(safe-area-inset-bottom))',
      }}
    >
      <div className="sr-only" aria-live="assertive">
        {call.callType === 'video'
          ? strings.calls.incomingVideo
          : strings.calls.incomingAudio}{' '}
        {call.peerName}
      </div>

      <div className="flex flex-col items-center gap-4 text-center">
        <span className="text-[15px] text-[var(--color-stage-muted)]">
          {call.callType === 'video'
            ? strings.calls.incomingVideo
            : strings.calls.incomingAudio}
        </span>

        {/* Mango ringing pulse */}
        <motion.div
          animate={{
            boxShadow: [
              '0 0 0 0px rgba(255, 180, 46, 0.7)',
              '0 0 0 22px rgba(255, 180, 46, 0)',
            ],
          }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
          className="mt-4 rounded-full p-1"
        >
          <Avatar
            src={call.peerAvatarUrl}
            name={call.peerName}
            size="lg"
          />
        </motion.div>

        <h1 className="mt-2 text-[30px] font-semibold tracking-tight">
          {call.peerName}
        </h1>

        {blocked ? (
          <button
            type="button"
            onClick={unlockAndPlay}
            className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--color-stage-surface)] px-4 py-2 text-[14px] text-white"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>{strings.calls.tapToHearAudio}</span>
          </button>
        ) : null}
      </div>

      <div className="flex items-center gap-10">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onDecline}
            aria-label={strings.calls.decline}
            className="flex h-[56px] w-[56px] items-center justify-center rounded-full bg-[var(--color-red)] text-white transition-transform active:scale-95"
          >
            <PhoneOff className="h-6 w-6" aria-hidden="true" />
          </button>
          <span className="text-[13px] text-[var(--color-stage-muted)]">
            {strings.calls.decline}
          </span>
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onAnswer}
            aria-label={strings.calls.answer}
            className="flex h-[56px] w-[56px] items-center justify-center rounded-full bg-[var(--color-green)] text-white transition-transform active:scale-95"
          >
            <Phone className="h-6 w-6" aria-hidden="true" />
          </button>
          <span className="text-[13px] text-[var(--color-stage-muted)]">
            {strings.calls.answer}
          </span>
        </div>
      </div>
    </div>
  );
}
