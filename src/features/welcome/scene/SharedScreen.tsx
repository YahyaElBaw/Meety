import { MousePointer2 } from 'lucide-react';

interface SharedScreenProps {
  cursorMoved: boolean;
  mode?: 'text' | 'motion';
}

export function SharedScreen({ cursorMoved, mode = 'text' }: SharedScreenProps) {
  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[14px] bg-[#FFFFFF] p-4 text-[#131A33]">
      {/* Document header */}
      <div className="flex items-center justify-between border-b border-[#D5DBEE] pb-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#2B4BF2]" />
          <span className="text-[14px] font-semibold tracking-tight text-[#131A33]">
            Launch plan
          </span>
        </div>
        <span className="rounded-full bg-[#EEF1F9] px-2.5 py-0.5 text-[11px] font-medium text-[#48527A]">
          {mode === 'text' ? 'Text' : 'Motion'}
        </span>
      </div>

      {/* Simple timeline */}
      <div className="my-3 space-y-2">
        <div className="flex items-center justify-between text-[11px] font-medium text-[#48527A]">
          <span>Milestones</span>
          <span>Q1</span>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-[11px] text-[#48527A]">Week 1</span>
            <div className="h-2.5 flex-1 rounded-full bg-[#EEF1F9]">
              <div className="h-2.5 w-3/4 rounded-full bg-[#2B4BF2]" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-[11px] text-[#48527A]">Week 2</span>
            <div className="h-2.5 flex-1 rounded-full bg-[#EEF1F9]">
              <div className="ml-[20%] h-2.5 w-3/5 rounded-full bg-[#17A673]" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-[11px] text-[#48527A]">Week 3</span>
            <div className="h-2.5 flex-1 rounded-full bg-[#EEF1F9]">
              <div className="ml-[45%] h-2.5 w-1/2 rounded-full bg-[#2B4BF2]/75" />
            </div>
          </div>
        </div>
      </div>

      {/* Small bar chart in cobalt tones */}
      <div className="flex items-end justify-between gap-2 border-t border-[#EEF1F9] pt-2.5">
        <div className="flex items-end gap-1.5">
          <span className="h-5 w-3.5 rounded-t-[4px] bg-[#D5DBEE]" />
          <span className="h-8 w-3.5 rounded-t-[4px] bg-[#A9B7FB]" />
          <span className="h-6 w-3.5 rounded-t-[4px] bg-[#6982F8]" />
          <span className="h-10 w-3.5 rounded-t-[4px] bg-[#2B4BF2]" />
          <span className="h-7 w-3.5 rounded-t-[4px] bg-[#1F3AD0]" />
        </div>
        <span className="text-[11px] text-[#48527A]">
          {mode === 'text' ? 'Crisp text · 15 fps' : 'Smooth motion · 30 fps'}
        </span>
      </div>

      {/* Omar's cursor moving smoothly between two points */}
      <div
        className="pointer-events-none absolute transition-transform duration-700 ease-out"
        style={{
          left: '28%',
          top: '44%',
          transform: cursorMoved ? 'translate(92px, 34px)' : 'translate(0px, 0px)',
        }}
      >
        <MousePointer2
          className="h-4 w-4 fill-[#17A673] text-[#131A33]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className="ml-3 -mt-1 inline-block rounded-[6px] bg-[#17A673] px-1.5 py-0.5 text-[10px] font-medium text-white">
          Omar
        </span>
      </div>
    </div>
  );
}
