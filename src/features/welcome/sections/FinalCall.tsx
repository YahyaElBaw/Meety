import { useWelcomeStrings } from '../../../strings/welcomeTranslations';
import { JoinField } from '../components/JoinField';
import { Reveal } from '../components/Reveal';
import { WelcomeButton } from '../components/WelcomeButton';

interface FinalCallProps {
  signingIn: boolean;
  configMissing: boolean;
  onStartMeeting: () => void;
  onJoinCode: (code: string) => void;
}

export function FinalCall({
  signingIn,
  configMissing,
  onStartMeeting,
  onJoinCode,
}: FinalCallProps) {
  const t = useWelcomeStrings();

  return (
    <section className="w-full bg-[var(--color-welcome-bg-soft)] py-[80px] lg:py-[128px]">
      <div className="mx-auto w-full max-w-[1200px] px-[24px] sm:px-[40px]">
        <Reveal>
          <div className="max-w-[680px]">
            <h2 className="text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-[var(--color-welcome-text)] lg:text-[40px] lg:leading-[46px]">
              {t.finalTitle}
            </h2>

            {!configMissing ? (
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-start">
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

                <JoinField onJoin={onJoinCode} className="sm:flex-1" />
              </div>
            ) : null}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
