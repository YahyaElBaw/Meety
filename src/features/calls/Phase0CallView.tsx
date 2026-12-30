import { useMemo, useState, type FormEvent } from 'react';
import { LiveKitRoom } from '@livekit/components-react';
import {
  getMissingConfigKeys,
  readPublicConfig,
} from '../../core/config';
import { buildRoomOptions } from '../../core/mediaConfig';
import { requestPhase0Token } from '../../core/phase0TokenClient';
import { strings } from '../../strings/en';
import { Phase0RoomStage } from './Phase0RoomStage';

interface ActiveSession {
  roomName: string;
  token: string;
  livekitUrl: string;
}

export function Phase0CallView() {
  const config = useMemo(
    () => readPublicConfig(import.meta.env as Record<string, string | undefined>),
    [],
  );
  const missingKeys = useMemo(() => getMissingConfigKeys(config), [config]);
  const roomOptions = useMemo(() => buildRoomOptions(), []);

  const [roomName, setRoomName] = useState('test-room');
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<ActiveSession | null>(null);

  const handleJoin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setJoining(true);

    try {
      const response = await requestPhase0Token(
        config.supabaseUrl,
        config.supabasePublishableKey,
        {
          roomName: roomName.trim(),
          identity: identity.trim(),
          password,
        },
      );

      setSession({
        roomName: roomName.trim(),
        token: response.token,
        livekitUrl: response.url || config.livekitUrl,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : strings.phase0.connectionErrorFallback,
      );
    } finally {
      setJoining(false);
    }
  };

  if (session) {
    return (
      <LiveKitRoom
        serverUrl={session.livekitUrl}
        token={session.token}
        connect={true}
        audio={true}
        video={true}
        options={roomOptions}
        onDisconnected={() => setSession(null)}
        onError={(err) => {
          setError(err.message || strings.phase0.connectionErrorFallback);
          setSession(null);
        }}
      >
        <Phase0RoomStage
          roomName={session.roomName}
          onLeave={() => setSession(null)}
        />
      </LiveKitRoom>
    );
  }

  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center p-4"
      style={{
        paddingTop: 'calc(16px + env(safe-area-inset-top))',
        paddingBottom: 'calc(16px + env(safe-area-inset-bottom))',
      }}
    >
      <div
        className="w-full max-w-md rounded-[14px] p-6"
        style={{ backgroundColor: 'var(--color-surface)' }}
      >
        <h1 className="text-[22px] font-semibold tracking-tight">
          {strings.phase0.title}
        </h1>
        <p
          className="mt-1 text-[15px]"
          style={{ color: 'var(--color-text-muted)' }}
        >
          {strings.phase0.subtitle}
        </p>

        {missingKeys.length > 0 ? (
          <div
            className="mt-5 rounded-[14px] p-4 text-[15px]"
            style={{ backgroundColor: 'var(--color-surface-subtle)' }}
          >
            <p className="font-medium">{strings.phase0.missingConfigTitle}</p>
            <p
              className="mt-1 text-[13px]"
              style={{ color: 'var(--color-text-muted)' }}
            >
              {strings.phase0.missingConfigBody}
            </p>
            <ul className="mt-2 list-disc ps-5 text-[13px]">
              {missingKeys.map((key) => (
                <li key={key}>
                  <code>{key}</code>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <form onSubmit={handleJoin} className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">
                {strings.phase0.roomLabel}
              </span>
              <input
                type="text"
                required
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder={strings.phase0.roomPlaceholder}
                autoCapitalize="none"
                autoCorrect="off"
                className="min-h-[44px] rounded-[14px] px-3.5 py-2.5 text-[16px]"
                style={{ backgroundColor: 'var(--color-surface-subtle)' }}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">
                {strings.phase0.nameLabel}
              </span>
              <input
                type="text"
                required
                value={identity}
                onChange={(e) => setIdentity(e.target.value)}
                placeholder={strings.phase0.namePlaceholder}
                className="min-h-[44px] rounded-[14px] px-3.5 py-2.5 text-[16px]"
                style={{ backgroundColor: 'var(--color-surface-subtle)' }}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">
                {strings.phase0.passwordLabel}
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={strings.phase0.passwordPlaceholder}
                className="min-h-[44px] rounded-[14px] px-3.5 py-2.5 text-[16px]"
                style={{ backgroundColor: 'var(--color-surface-subtle)' }}
              />
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-[14px] px-3.5 py-2.5 text-[15px] text-white"
                style={{ backgroundColor: 'var(--color-red)' }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={joining}
              className="mt-1 min-h-[48px] rounded-[14px] px-4 py-3 text-[15px] font-semibold text-white transition-opacity disabled:opacity-60"
              style={{ backgroundColor: 'var(--color-cobalt)' }}
            >
              {joining
                ? strings.phase0.joiningButton
                : strings.phase0.joinButton}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
