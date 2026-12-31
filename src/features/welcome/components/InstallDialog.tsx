import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Monitor, Smartphone, X } from 'lucide-react';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';

interface InstallDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InstallDialog({ open, onOpenChange }: InstallDialogProps) {
  const t = useWelcomeStrings();
  const [tab, setTab] = useState<'iphone' | 'pc'>('iphone');
  const steps = tab === 'iphone' ? t.installIphoneSteps : t.installPcSteps;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#131A33]/55" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-[460px] -translate-x-1/2 -translate-y-1/2 rounded-[20px] border border-[var(--color-welcome-line)] bg-[var(--color-welcome-surface)] p-6 text-[var(--color-welcome-text)] focus:outline-none"
          style={{ boxShadow: 'var(--shadow-welcome-elevated)' }}
        >
          <div className="flex items-center justify-between gap-4">
            <Dialog.Title className="text-[20px] font-semibold">
              {t.installDialogTitle}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t.closeLabel}
                className="inline-flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[12px] text-[var(--color-welcome-text-secondary)] hover:bg-[var(--color-welcome-bg-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)]"
              >
                <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <div
            role="tablist"
            aria-label={t.installDialogTitle}
            className="mt-4 grid grid-cols-2 gap-1 rounded-[12px] bg-[var(--color-welcome-bg-soft)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'iphone'}
              onClick={() => setTab('iphone')}
              className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[10px] text-[14px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)] ${
                tab === 'iphone'
                  ? 'bg-[var(--color-welcome-surface)] text-[var(--color-welcome-text)]'
                  : 'text-[var(--color-welcome-text-secondary)] hover:text-[var(--color-welcome-text)]'
              }`}
            >
              <Smartphone className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{t.installTabIphone}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'pc'}
              onClick={() => setTab('pc')}
              className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[10px] text-[14px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cobalt)] ${
                tab === 'pc'
                  ? 'bg-[var(--color-welcome-surface)] text-[var(--color-welcome-text)]'
                  : 'text-[var(--color-welcome-text-secondary)] hover:text-[var(--color-welcome-text)]'
              }`}
            >
              <Monitor className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{t.installTabPc}</span>
            </button>
          </div>

          <ol className="mt-5 space-y-3 text-[15px] leading-[24px]">
            {steps.map((step, i) => (
              <li key={step} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-welcome-bg-soft)] text-[13px] font-semibold text-[var(--color-welcome-text)]">
                  {i + 1}
                </span>
                <span className="text-[var(--color-welcome-text-secondary)]">
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
