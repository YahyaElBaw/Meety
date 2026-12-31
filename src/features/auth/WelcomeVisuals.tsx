import { useEffect, useState } from 'react';
import {
  Hand,
  MessageSquare,
  Mic,
  MonitorUp,
  PhoneOff,
  PlusSquare,
  Share,
  Video,
} from 'lucide-react';

interface IllustratedPersonProps {
  skin: string;
  shirt: string;
  hair: string;
  bg: string;
  name: string;
  speaking: boolean;
}

function IllustratedPersonTile({
  skin,
  shirt,
  hair,
  bg,
  name,
  speaking,
}: IllustratedPersonProps) {
  return (
    <div
      className="relative flex aspect-[4/3] flex-col items-center justify-end overflow-hidden rounded-[14px] transition-shadow duration-300"
      style={{
        backgroundColor: bg,
        boxShadow: speaking
          ? '0 0 0 2.5px var(--color-mango)'
          : '0 0 0 1px rgba(255,255,255,0.08)',
      }}
    >
      <svg
        viewBox="0 0 120 96"
        aria-hidden="true"
        className="h-full w-full max-w-[116px]"
      >
        {/* Shoulders */}
        <path
          d="M22 96c0-18 17-30 38-30s38 12 38 30H22Z"
          fill={shirt}
        />
        {/* Neck */}
        <rect x="52" y="54" width="16" height="16" rx="8" fill={skin} />
        {/* Hair back */}
        <circle cx="60" cy="37" r="21" fill={hair} />
        {/* Face */}
        <circle cx="60" cy="41" r="17" fill={skin} />
        {/* Hair front */}
        <path
          d="M43 38c3-11 15-16 26-12 5 2 8 6 9 11-5-4-11-6-18-6-7 0-12 2-17 7Z"
          fill={hair}
        />
        {/* Eyes & smile */}
        <circle cx="54" cy="41" r="1.8" fill="#131A33" />
        <circle cx="66" cy="41" r="1.8" fill="#131A33" />
        <path
          d="M55 48c3 2.5 7 2.5 10 0"
          stroke="#131A33"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      </svg>

      <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between">
        <span className="rounded-[6px] bg-[#131A33]/80 px-2 py-0.5 text-[11px] font-medium text-[#E9EDFB]">
          {name}
        </span>
        {speaking ? (
          <span
            className="flex h-5 w-5 items-center justify-center rounded-full text-[#131A33]"
            style={{ backgroundColor: 'var(--color-mango)' }}
          >
            <Mic className="h-3 w-3" />
          </span>
        ) : null}
      </div>
    </div>
  );
}

const SPEAKERS: Omit<IllustratedPersonProps, 'speaking'>[] = [
  {
    name: 'Alex',
    skin: '#F3C6A5',
    shirt: '#2B4BF2',
    hair: '#1E2749',
    bg: '#1D274A',
  },
  {
    name: 'Sam',
    skin: '#D99B72',
    shirt: '#17A673',
    hair: '#14192E',
    bg: '#202B52',
  },
  {
    name: 'Nour',
    skin: '#EAC09E',
    shirt: '#4A5D9E',
    hair: '#2B2438',
    bg: '#192242',
  },
];

export function HeroMeetingVisual() {
  const [activeSpeaker, setActiveSpeaker] = useState(0);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const id = window.setInterval(() => {
      setActiveSpeaker((prev) => (prev + 1) % SPEAKERS.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      aria-label="Preview of a Meety call with a shared screen and three participants"
      className="rounded-[18px] bg-[var(--color-stage)] p-3 text-[var(--color-stage-text)]"
    >
      {/* Top stage bar */}
      <div className="mb-2.5 flex items-center justify-between px-1 text-[12px] text-[var(--color-stage-muted)]">
        <span className="inline-flex items-center gap-2 font-medium text-[var(--color-stage-text)]">
          <span className="h-2 w-2 rounded-full bg-[var(--color-green)]" />
          m/abc-defg-hij
        </span>
        <span>04:18</span>
      </div>

      {/* Main layout: shared screen + 3 illustrated participants */}
      <div className="grid gap-2 sm:grid-cols-12">
        {/* Shared screen */}
        <div className="flex flex-col justify-between rounded-[14px] bg-[var(--color-paper)] p-3.5 text-[var(--color-ink)] sm:col-span-8">
          <div className="flex items-center justify-between border-b border-[#E4E8F3] pb-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-cobalt)]">
              <MonitorUp className="h-3.5 w-3.5" />
              Alex is sharing
            </span>
            <span className="rounded-full bg-[#EEF1F9] px-2 py-0.5 text-[10px] font-medium text-[#525B7A]">
              Text &amp; slides
            </span>
          </div>

          <div className="my-3 space-y-2">
            <p className="text-[14px] font-semibold text-[#131A33]">
              Launch checklist
            </p>
            <div className="space-y-1.5 text-[12px] text-[#525B7A]">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#17A673]" />
                <span>Share link with guests</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#17A673]" />
                <span>Check audio &amp; screen clarity</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#2B4BF2]" />
                <span>Review notes in chat</span>
              </div>
            </div>
          </div>

          <div className="h-1.5 w-2/3 rounded-full bg-[#EEF1F9]">
            <div className="h-1.5 w-3/4 rounded-full bg-[#2B4BF2]" />
          </div>
        </div>

        {/* 3 illustrated participants */}
        <div className="grid grid-cols-3 gap-2 sm:col-span-4 sm:grid-cols-1">
          {SPEAKERS.map((person, index) => (
            <IllustratedPersonTile
              key={person.name}
              {...person}
              speaking={activeSpeaker === index}
            />
          ))}
        </div>
      </div>

      {/* Control bar */}
      <div className="mt-3 flex items-center justify-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-stage-surface)] text-[var(--color-stage-text)]">
          <Mic className="h-4 w-4" />
        </span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-stage-surface)] text-[var(--color-stage-text)]">
          <Video className="h-4 w-4" />
        </span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-cobalt)] text-white">
          <MonitorUp className="h-4 w-4" />
        </span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-stage-surface)] text-[var(--color-stage-text)]">
          <Hand className="h-4 w-4" />
        </span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-stage-surface)] text-[var(--color-stage-text)]">
          <MessageSquare className="h-4 w-4" />
        </span>
        <span className="flex h-9 w-11 items-center justify-center rounded-full bg-[var(--color-red)] text-white">
          <PhoneOff className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
}

export function ScreenShareSnippet() {
  return (
    <div
      aria-hidden="true"
      className="rounded-[14px] bg-[var(--color-stage)] p-3"
    >
      <div className="rounded-[10px] bg-[var(--color-paper)] p-3 text-[#131A33]">
        <div className="flex items-center justify-between text-[11px] font-medium text-[#525B7A]">
          <span>Quarterly notes.pdf</span>
          <span className="text-[var(--color-cobalt)]">Text mode</span>
        </div>
        <p className="mt-2 font-mono text-[12px] leading-relaxed text-[#131A33]">
          Q3 target: 720p · 15 fps · maintain resolution
        </p>
      </div>
    </div>
  );
}

export function LobbyInviteSnippet() {
  return (
    <div
      aria-hidden="true"
      className="space-y-2 rounded-[14px] bg-[var(--color-surface)] p-3 ring-1 ring-black/10 dark:ring-white/10"
    >
      <div className="flex items-center justify-between rounded-[10px] bg-[var(--color-surface-subtle)] px-3 py-2 text-[12px]">
        <span className="font-mono text-[var(--color-text)]">
          meety.app/m/abc-defg-hij
        </span>
        <span className="font-medium text-[var(--color-cobalt)]">Copy</span>
      </div>
      <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[var(--color-stage)] px-3 py-2 text-[12px] text-[var(--color-stage-text)]">
        <span className="truncate font-medium">Nour (Guest) is waiting</span>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-[var(--color-green)] px-2.5 py-0.5 text-[11px] font-semibold text-white">
            Admit
          </span>
          <span className="rounded-full bg-[var(--color-stage-surface)] px-2.5 py-0.5 text-[11px] text-[var(--color-stage-muted)]">
            Refuse
          </span>
        </div>
      </div>
    </div>
  );
}

export function DevicesSnippet() {
  return (
    <div
      aria-hidden="true"
      className="space-y-2 rounded-[14px] bg-[var(--color-surface)] p-3 ring-1 ring-black/10 dark:ring-white/10"
    >
      <div className="flex items-center justify-between rounded-[10px] bg-[var(--color-surface-subtle)] px-3 py-2 text-[12px] text-[var(--color-text)]">
        <span className="inline-flex items-center gap-2 font-medium">
          <Share className="h-3.5 w-3.5 text-[var(--color-cobalt)]" />
          Safari Share
        </span>
        <span className="text-[var(--color-text-muted)]">iPhone</span>
      </div>
      <div className="flex items-center justify-between rounded-[10px] bg-[var(--color-surface-subtle)] px-3 py-2 text-[12px] text-[var(--color-text)]">
        <span className="inline-flex items-center gap-2 font-medium">
          <PlusSquare className="h-3.5 w-3.5 text-[var(--color-cobalt)]" />
          Add to Home Screen
        </span>
        <span className="text-[var(--color-text-muted)]">App icon</span>
      </div>
    </div>
  );
}
