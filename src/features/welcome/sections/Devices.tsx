import { useRef, useState } from 'react';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';
import { InstallDialog } from '../components/InstallDialog';
import { Reveal } from '../components/Reveal';
import { DesktopScene } from '../scene/DesktopScene';
import { PhoneScene } from '../scene/PhoneScene';
import { useSceneTimeline } from '../scene/useSceneTimeline';

export function Devices() {
  const t = useWelcomeStrings();
  const [installOpen, setInstallOpen] = useState(false);
  const stillRef = useRef<HTMLDivElement | null>(null);
  const stillTimeline = useSceneTimeline(stillRef, true);

  return (
    <section className="mx-auto w-full max-w-[1200px] px-[24px] py-[80px] sm:px-[40px] lg:py-[128px]">
      <Reveal>
        <div className="max-w-[62ch] text-start">
          <h2 className="text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-[var(--color-welcome-text)] lg:text-[40px] lg:leading-[46px]">
            {t.devicesTitle}
          </h2>
          <p className="mt-4 text-[17px] leading-[27px] text-[var(--color-welcome-text-secondary)] lg:text-[20px] lg:leading-[32px]">
            {t.devicesBody}
          </p>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setInstallOpen(true)}
              className="inline-flex min-h-[44px] cursor-pointer items-center rounded-[12px] text-[16px] font-medium text-[var(--color-welcome-link)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
            >
              {t.devicesInstallLink}
            </button>
          </div>
          <p className="mt-2 text-[14px] leading-[20px] text-[var(--color-welcome-text-secondary)]">
            {t.devicesIosNote}
          </p>
        </div>

        <div
          ref={stillRef}
          aria-hidden="true"
          className="mt-10 grid items-center gap-[24px] lg:grid-cols-12"
        >
          <div className="lg:col-span-8">
            <DesktopScene timeline={stillTimeline} />
          </div>
          <div className="flex justify-center lg:col-span-4">
            <PhoneScene timeline={stillTimeline} className="w-[216px]" />
          </div>
        </div>
      </Reveal>

      <InstallDialog open={installOpen} onOpenChange={setInstallOpen} />
    </section>
  );
}
