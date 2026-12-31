import { type KeyboardEvent, useState } from 'react';
import { ChevronDown, FileText, Pin, Wifi } from 'lucide-react';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';
import { Reveal } from '../components/Reveal';
import { ParticipantTile } from '../scene/ParticipantTile';
import { SharedScreen } from '../scene/SharedScreen';

function FeaturePreview({ index }: { index: number }) {
  const [shareMode, setShareMode] = useState<'text' | 'motion'>('text');
  const [layoutMode, setLayoutMode] = useState<'speaker' | 'grid'>('speaker');
  const [pinned, setPinned] = useState(false);
  const [weakNetwork, setWeakNetwork] = useState(true);

  if (index === 0) {
    return (
      <div className="space-y-3 rounded-[20px] bg-[#131A33] p-4 text-[#E9EDFB]">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] font-medium text-[#AEB8DC]">
            Share mode
          </span>
          <div className="inline-flex rounded-[10px] bg-[#1C2444] p-1">
            <button
              type="button"
              onClick={() => setShareMode('text')}
              className={`min-h-[36px] cursor-pointer rounded-[8px] px-3 text-[13px] font-medium transition-colors ${
                shareMode === 'text'
                  ? 'bg-[#2B4BF2] text-white'
                  : 'text-[#AEB8DC] hover:text-white'
              }`}
            >
              Text
            </button>
            <button
              type="button"
              onClick={() => setShareMode('motion')}
              className={`min-h-[36px] cursor-pointer rounded-[8px] px-3 text-[13px] font-medium transition-colors ${
                shareMode === 'motion'
                  ? 'bg-[#2B4BF2] text-white'
                  : 'text-[#AEB8DC] hover:text-white'
              }`}
            >
              Motion
            </button>
          </div>
        </div>
        <div className="h-[250px]">
          <SharedScreen cursorMoved={shareMode === 'motion'} mode={shareMode} />
        </div>
      </div>
    );
  }

  if (index === 1) {
    return (
      <div className="space-y-3 rounded-[20px] bg-[#131A33] p-4 text-[#E9EDFB]">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-[10px] bg-[#1C2444] p-1">
            <button
              type="button"
              onClick={() => setLayoutMode('speaker')}
              className={`min-h-[36px] cursor-pointer rounded-[8px] px-3 text-[13px] font-medium ${
                layoutMode === 'speaker'
                  ? 'bg-[#2B4BF2] text-white'
                  : 'text-[#AEB8DC]'
              }`}
            >
              Speaker
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('grid')}
              className={`min-h-[36px] cursor-pointer rounded-[8px] px-3 text-[13px] font-medium ${
                layoutMode === 'grid'
                  ? 'bg-[#2B4BF2] text-white'
                  : 'text-[#AEB8DC]'
              }`}
            >
              Grid
            </button>
          </div>
          <button
            type="button"
            onClick={() => setPinned((p) => !p)}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium ${
              pinned
                ? 'bg-[#2B4BF2] text-white'
                : 'bg-[#1C2444] text-[#AEB8DC]'
            }`}
          >
            <Pin className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{pinned ? 'Pinned Omar' : 'Pin'}</span>
          </button>
        </div>

        {layoutMode === 'speaker' ? (
          <div className="grid h-[250px] grid-cols-12 gap-2.5">
            <div className="col-span-8">
              <ParticipantTile
                name={pinned ? 'Omar' : 'Lina'}
                person={pinned ? 'omar' : 'lina'}
                speaking
              />
            </div>
            <div className="col-span-4 grid grid-rows-2 gap-2.5">
              <ParticipantTile
                name={pinned ? 'Lina' : 'Omar'}
                person={pinned ? 'lina' : 'omar'}
                speaking={false}
              />
              <ParticipantTile name="Sami" person="sami" speaking={false} />
            </div>
          </div>
        ) : (
          <div className="grid h-[250px] grid-cols-2 gap-2.5">
            <ParticipantTile name="Lina" person="lina" speaking />
            <ParticipantTile name="Omar" person="omar" speaking={false} />
            <ParticipantTile name="Sami" person="sami" speaking={false} />
            <ParticipantTile name="Maya" person="maya" speaking={false} />
          </div>
        )}
      </div>
    );
  }

  if (index === 2) {
    return (
      <div className="flex h-[310px] flex-col justify-between rounded-[20px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)] p-4">
        <div className="space-y-3 text-[14px]">
          <div className="rounded-[12px] bg-[var(--color-welcome-bg-soft)] p-3">
            <p className="text-[12px] font-semibold text-[var(--color-welcome-text)]">
              Lina
            </p>
            <p className="mt-0.5 text-[var(--color-welcome-text-secondary)]">
              Here is the updated timeline for next week.
            </p>
          </div>
          <div className="flex items-center gap-2.5 rounded-[12px] border border-[var(--color-welcome-line)] p-3">
            <FileText
              className="h-5 w-5 shrink-0 text-[var(--color-cobalt)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-[var(--color-welcome-text)]">
                Launch-plan-v2.pdf
              </p>
              <p className="text-[12px] text-[var(--color-welcome-text-secondary)]">
                420 KB
              </p>
            </div>
          </div>
          <div className="rounded-[12px] bg-[var(--color-cobalt)] p-3 text-white">
            <p className="text-[12px] font-semibold text-white/85">Omar</p>
            <p className="mt-0.5">The timeline looks good to me.</p>
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--color-welcome-line)] px-3 py-2 text-[13px] text-[var(--color-welcome-text-secondary)]">
          Send a message to the meeting…
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-[20px] bg-[#131A33] p-4 text-[#E9EDFB]">
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-2 text-[13px]">
          <Wifi
            className={`h-4 w-4 ${
              weakNetwork ? 'text-[#FFB42E]' : 'text-[#17A673]'
            }`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{weakNetwork ? 'Weak signal · Voice first' : 'Good signal'}</span>
        </div>
        <button
          type="button"
          onClick={() => setWeakNetwork((w) => !w)}
          className="min-h-[36px] cursor-pointer rounded-[10px] bg-[#1C2444] px-3 text-[13px] font-medium text-[#E9EDFB]"
        >
          {weakNetwork ? 'Simulate good' : 'Simulate weak'}
        </button>
      </div>

      <div className="grid h-[250px] grid-cols-2 gap-3">
        <ParticipantTile
          name="Lina"
          person="lina"
          speaking
          cameraOff={false}
          className={weakNetwork ? 'opacity-85' : ''}
        />
        <ParticipantTile
          name="Omar"
          person="omar"
          speaking={false}
          cameraOff={weakNetwork}
        />
      </div>
    </div>
  );
}

export function FeatureShowcase() {
  const t = useWelcomeStrings();
  const [activeIndex, setActiveIndex] = useState(0);
  const [mobileOpen, setMobileOpen] = useState<number | null>(0);

  const items = [
    { title: t.feature1Title, body: t.feature1Body },
    { title: t.feature2Title, body: t.feature2Body },
    { title: t.feature3Title, body: t.feature3Body },
    { title: t.feature4Title, body: t.feature4Body },
  ];

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveIndex((idx + 1) % items.length);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveIndex((idx - 1 + items.length) % items.length);
    }
  };

  return (
    <section
      id="features"
      className="mx-auto w-full max-w-[1200px] px-[24px] py-[80px] sm:px-[40px] lg:py-[128px]"
    >
      <Reveal>
        <h2 className="max-w-[62ch] text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-[var(--color-welcome-text)] lg:text-[40px] lg:leading-[46px]">
          {t.featuresTitle}
        </h2>

        {/* Desktop tabs */}
        <div className="mt-10 hidden items-start gap-[24px] lg:grid lg:grid-cols-12">
          <div
            role="tablist"
            aria-label={t.featuresTitle}
            className="space-y-2 lg:col-span-5"
          >
            {items.map((item, idx) => {
              const selected = activeIndex === idx;
              return (
                <button
                  key={item.title}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  id={`feature-tab-${idx}`}
                  aria-controls={`feature-panel-${idx}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveIndex(idx)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`w-full cursor-pointer rounded-[14px] border p-4 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)] ${
                    selected
                      ? 'border-[var(--color-cobalt)] bg-[var(--color-welcome-bg-soft)]'
                      : 'border-transparent hover:bg-[var(--color-welcome-bg-soft)]/60'
                  }`}
                >
                  <p className="text-[19px] leading-[26px] font-semibold text-[var(--color-welcome-text)] lg:text-[22px] lg:leading-[30px]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-[16px] leading-[26px] text-[var(--color-welcome-text-secondary)]">
                    {item.body}
                  </p>
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id={`feature-panel-${activeIndex}`}
            aria-labelledby={`feature-tab-${activeIndex}`}
            className="transition-opacity duration-250 lg:col-span-7"
          >
            <FeaturePreview key={activeIndex} index={activeIndex} />
          </div>
        </div>

        {/* Mobile accordion */}
        <div className="mt-6 space-y-3 lg:hidden">
          {items.map((item, idx) => {
            const open = mobileOpen === idx;
            return (
              <div
                key={item.title}
                className="overflow-hidden rounded-[16px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)]"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setMobileOpen(open ? null : idx)}
                  className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 p-4 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
                >
                  <span className="text-[19px] leading-[26px] font-semibold text-[var(--color-welcome-text)]">
                    {item.title}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[var(--color-welcome-text-secondary)] transition-transform duration-200 ${
                      open ? 'rotate-180' : ''
                    }`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>
                {open ? (
                  <div className="space-y-4 border-t border-[var(--color-welcome-line)] p-4">
                    <p className="text-[16px] leading-[26px] text-[var(--color-welcome-text-secondary)]">
                      {item.body}
                    </p>
                    <FeaturePreview index={idx} />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </Reveal>
    </section>
  );
}
