import { useState } from 'react';
import { Calendar, Check, Copy, Video } from 'lucide-react';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';
import { Reveal } from '../components/Reveal';

const SAMPLE_LINK = 'https://meety.app/m/abc-defg-hij';

export function HowItWorks() {
  const t = useWelcomeStrings();
  const [copied, setCopied] = useState(false);

  const handleCopySample = async () => {
    try {
      await navigator.clipboard.writeText(SAMPLE_LINK);
    } catch {
      // Clipboard fallback still confirms interaction on sample link
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section
      id="how-it-works"
      className="w-full bg-[var(--color-welcome-bg-soft)] py-[80px] lg:py-[128px]"
    >
      <div className="mx-auto w-full max-w-[1200px] px-[24px] sm:px-[40px]">
        <Reveal>
          <h2 className="max-w-[62ch] text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-[var(--color-welcome-text)] lg:text-[40px] lg:leading-[46px]">
            {t.howTitle}
          </h2>

          <div className="relative mt-10 grid gap-[24px] lg:grid-cols-3">
            {/* Thin connecting line on PC */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-10 right-10 top-5 hidden h-px bg-[var(--color-welcome-line)] lg:block"
            />

            {/* Step 1 */}
            <div className="relative flex flex-col gap-4 rounded-[20px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)] p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-cobalt)] text-[15px] font-semibold text-white">
                  1
                </span>
                <h3 className="text-[19px] leading-[26px] font-semibold text-[var(--color-welcome-text)] lg:text-[22px] lg:leading-[30px]">
                  {t.how1Title}
                </h3>
              </div>

              <div
                aria-hidden="true"
                className="space-y-1.5 rounded-[14px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-bg)] p-2.5"
              >
                <div className="flex items-center gap-2.5 rounded-[10px] bg-[var(--color-welcome-bg-soft)] px-3 py-2 text-[14px] font-medium text-[var(--color-welcome-text)]">
                  <Video className="h-4 w-4 text-[var(--color-cobalt)]" strokeWidth={1.75} />
                  <span>{t.how1StartNow}</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[14px] font-medium text-[var(--color-welcome-text-secondary)]">
                  <Calendar className="h-4 w-4 text-[var(--color-cobalt)]" strokeWidth={1.75} />
                  <span>{t.how1Schedule}</span>
                </div>
              </div>
            </div>

            {/* Step 2 */}
            <div className="relative flex flex-col gap-4 rounded-[20px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)] p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-cobalt)] text-[15px] font-semibold text-white">
                  2
                </span>
                <h3 className="text-[19px] leading-[26px] font-semibold text-[var(--color-welcome-text)] lg:text-[22px] lg:leading-[30px]">
                  {t.how2Title}
                </h3>
              </div>

              <div className="flex min-h-[52px] items-center justify-between gap-2 rounded-[12px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-bg)] pl-3 pr-1.5">
                <span className="truncate font-mono text-[13px] text-[var(--color-welcome-text)]">
                  meety.app/m/abc-defg-hij
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopySample()}
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] bg-[var(--color-cobalt)] px-3 text-[13px] font-medium text-white hover:bg-[var(--color-welcome-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
                >
                  {copied ? (
                    <Check className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{copied ? t.how2Copied : t.how2Copy}</span>
                </button>
              </div>
            </div>

            {/* Step 3 */}
            <div className="relative flex flex-col gap-4 rounded-[20px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)] p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-cobalt)] text-[15px] font-semibold text-white">
                  3
                </span>
                <h3 className="text-[19px] leading-[26px] font-semibold text-[var(--color-welcome-text)] lg:text-[22px] lg:leading-[30px]">
                  {t.how3Title}
                </h3>
              </div>

              <div
                aria-hidden="true"
                className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[#131A33] p-3 text-[13px] text-[#E9EDFB]"
              >
                <span className="font-medium">{t.how3Waiting}</span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-[8px] bg-[#17A673] px-2.5 py-1 text-[12px] font-semibold text-white">
                    {t.how3Admit}
                  </span>
                  <span className="rounded-[8px] bg-[#1C2444] px-2.5 py-1 text-[12px] text-[#AEB8DC]">
                    {t.how3Refuse}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
