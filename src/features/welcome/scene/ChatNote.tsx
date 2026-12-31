interface ChatNoteProps {
  visible: boolean;
}

export function ChatNote({ visible }: ChatNoteProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute bottom-16 left-4 z-10 max-w-[240px] rounded-[14px] bg-[#182040] px-3 py-2 text-[13px] leading-[18px] text-[#E9EDFB] ring-1 ring-white/10 transition-all duration-300 ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
      }`}
    >
      <p className="text-[11px] font-medium text-[#AEB8DC]">Omar</p>
      <p className="mt-0.5">The timeline looks good to me</p>
    </div>
  );
}
