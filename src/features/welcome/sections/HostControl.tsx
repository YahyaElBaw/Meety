import { Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { useWelcomeStrings } from '../../../strings/welcomeTranslations';
import { Reveal } from '../components/Reveal';

export function HostControl() {
  const t = useWelcomeStrings();

  const points = [
    { icon: UserCheck, text: t.hostPoint1 },
    { icon: Lock, text: t.hostPoint2 },
    { icon: ShieldCheck, text: t.hostPoint3 },
  ];

  return (
    <section className="w-full bg-[#131A33] py-[80px] text-[#E9EDFB] lg:py-[128px]">
      <div className="mx-auto w-full max-w-[1200px] px-[24px] sm:px-[40px]">
        <Reveal>
          <div className="grid items-center gap-[24px] lg:grid-cols-12 lg:gap-12">
            <div className="text-start lg:col-span-6">
              <h2 className="max-w-[62ch] text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-white lg:text-[40px] lg:leading-[46px]">
                {t.hostTitle}
              </h2>
              <p className="mt-4 max-w-[62ch] text-[17px] leading-[27px] text-[#AEB8DC] lg:text-[20px] lg:leading-[32px]">
                {t.hostBody}
              </p>

              <ul className="mt-6 space-y-3">
                {points.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-3 text-[16px] leading-[26px]">
                    <Icon
                      className="h-5 w-5 shrink-0 text-[#A9B7FB]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>

              <p className="mt-6 text-[14px] leading-[20px] text-[#AEB8DC]">
                {t.hostEncryptedNote}
              </p>
            </div>

            {/* People panel preview */}
            <div
              aria-hidden="true"
              className="rounded-[20px] border border-[#2C3763] bg-[#182040] p-5 lg:col-span-6"
            >
              <div className="space-y-4">
                <div>
                  <p className="text-[12px] font-semibold text-[#AEB8DC]">
                    {t.hostWaitingLabel}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-[14px] bg-[#131A33] p-3">
                    <span className="text-[14px] font-medium text-white">
                      {t.how3Waiting}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="rounded-[10px] bg-[#17A673] px-3 py-1 text-[12px] font-semibold text-white">
                        {t.how3Admit}
                      </span>
                      <span className="rounded-[10px] bg-[#1C2444] px-3 py-1 text-[12px] text-[#AEB8DC]">
                        {t.how3Refuse}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <p className="text-[12px] font-semibold text-[#AEB8DC]">
                    {t.hostInsideLabel}
                  </p>
                  <ul className="mt-2 divide-y divide-[#2C3763] rounded-[14px] bg-[#131A33] px-3">
                    <li className="flex items-center justify-between py-2.5 text-[14px]">
                      <span className="font-medium text-white">Lina</span>
                      <span className="rounded-full bg-[#2B4BF2] px-2.5 py-0.5 text-[11px] font-medium text-white">
                        {t.hostRoleLabel}
                      </span>
                    </li>
                    <li className="flex items-center justify-between py-2.5 text-[14px]">
                      <span className="text-[#E9EDFB]">Omar</span>
                      <span className="text-[12px] text-[#AEB8DC]">Mic on</span>
                    </li>
                    <li className="flex items-center justify-between py-2.5 text-[14px]">
                      <span className="text-[#E9EDFB]">Sami</span>
                      <span className="text-[12px] text-[#AEB8DC]">Mic on</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
