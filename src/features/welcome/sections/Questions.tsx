import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';
import { Reveal } from '../components/Reveal';

export function Questions() {
  const t = useWelcomeStrings();
  const [openIndices, setOpenIndices] = useState<number[]>([0]);

  const items = [
    { q: t.q1, a: t.a1 },
    { q: t.q2, a: t.a2 },
    { q: t.q3, a: t.a3 },
    { q: t.q4, a: t.a4 },
  ];

  const toggle = (idx: number) => {
    setOpenIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
    );
  };

  return (
    <section
      id="questions"
      className="mx-auto w-full max-w-[1200px] px-[24px] py-[80px] sm:px-[40px] lg:py-[128px]"
    >
      <Reveal>
        <div className="max-w-[760px]">
          <h2 className="text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-[var(--color-welcome-text)] lg:text-[40px] lg:leading-[46px]">
            {t.questionsTitle}
          </h2>

          <div className="mt-8 divide-y divide-[var(--color-welcome-line)] border-y border-[var(--color-welcome-line)]">
            {items.map((item, idx) => {
              const isOpen = openIndices.includes(idx);
              const panelId = `faq-panel-${idx}`;
              const btnId = `faq-btn-${idx}`;
              return (
                <div key={item.q}>
                  <h3>
                    <button
                      id={btnId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggle(idx)}
                      className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-4 py-4 text-start text-[19px] leading-[26px] font-semibold text-[var(--color-welcome-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)] lg:text-[22px] lg:leading-[30px]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-[var(--color-welcome-text-secondary)] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>
                  </h3>
                  {isOpen ? (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={btnId}
                      className="pb-5 text-[16px] leading-[26px] text-[var(--color-welcome-text-secondary)]"
                    >
                      {item.a}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </Reveal>
    </section>
  );
}
