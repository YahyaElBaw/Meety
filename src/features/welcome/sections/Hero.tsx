import { useRef } from 'react';
import { strings } from '../../../strings/en';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';
import { JoinField } from '../components/JoinField';
import { WelcomeButton } from '../components/WelcomeButton';
import { DesktopScene } from '../scene/DesktopScene';
import { PhoneScene } from '../scene/PhoneScene';
import { useSceneTimeline } from '../scene/useSceneTimeline';

interface HeroProps {
  signingIn: boolean;
  authError: string | null;
  configMissing: boolean;
  missingKeys: string[];
  onStartMeeting: () => void;
  onJoinCode: (code: string) => void;
}

export function Hero({
  signingIn,
  authError,
  configMissing,
  missingKeys,
  onStartMeeting,
  onJoinCode,
}: HeroProps) {
  const t = useWelcomeStrings();
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const timeline = useSceneTimeline(sceneRef);

  return (
    <section className="mx-auto w-full max-w-[1200px] px-[24px] pb-[80px] pt-6 sm:px-[40px] sm:pt-10 lg:pb-[128px] lg:pt-14">
      <div className="grid items-center gap-[24px] lg:grid-cols-12">
        {/* Left 5 columns on PC; above the fold on 390x844 iPhone */}
        <div className="text-left lg:col-span-5">
          <h1 className="max-w-[62ch] text-[38px] leading-[42px] font-semibold tracking-[-0.02em] text-[var(--color-welcome-text)] lg:text-[64px] lg:leading-[68px]">
            {t.heroTitle}
          </h1>

          <p className="mt-4 max-w-[62ch] text-[17px] leading-[27px] font-normal text-[var(--color-welcome-text-secondary)] lg:mt-6 lg:text-[20px] lg:leading-[32px]">
            {t.heroLead}
          </p>

          {configMissing ? (
            <div className="mt-6 rounded-[20px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-bg-soft)] p-5 text-[15px]">
              <p className="font-semibold text-[var(--color-welcome-text)]">
                {strings.common.missingConfigTitle}
              </p>
              <p className="mt-1 text-[14px] text-[var(--color-welcome-text-secondary)]">
                {strings.common.missingConfigBody}
              </p>
              <ul className="mt-2 list-disc ps-5 text-[13px] text-[var(--color-welcome-text)]">
                {missingKeys.map((key) => (
                  <li key={key}>
                    <code>{key}</code>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="mt-6 space-y-3 lg:mt-8">
              {authError ? (
                <div
                  role="alert"
                  className="rounded-[12px] bg-[var(--color-red)] px-4 py-3 text-[14px] text-white"
                >
                  {authError}
                </div>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
                <WelcomeButton
                  type="button"
                  variant="primary"
                  size="large"
                  loading={signingIn}
                  onClick={onStartMeeting}
                  className="w-full shrink-0 sm:w-auto"
                >
                  {t.startMeeting}
                </WelcomeButton>

                <JoinField onJoin={onJoinCode} className="min-w-[280px] sm:flex-1" />
              </div>

              <p className="text-[14px] leading-[20px] text-[var(--color-welcome-text-secondary)]">
                {t.guestNote}
              </p>
            </div>
          )}
        </div>

        {/* Right 7 columns on PC; below controls on phone */}
        <div
          ref={sceneRef}
          role="img"
          aria-label={t.sceneAlt}
          className="relative mt-4 rounded-[24px] bg-[var(--color-welcome-bg-soft)] p-3 sm:p-5 lg:col-span-7 lg:mt-0 lg:-mr-6 lg:p-6"
        >
          <DesktopScene timeline={timeline} elevated />

          <div className="pointer-events-none hidden sm:block sm:absolute sm:-bottom-6 sm:-right-2 lg:-bottom-8 lg:-right-4">
            <PhoneScene timeline={timeline} />
          </div>
        </div>
      </div>
    </section>
  );
}
