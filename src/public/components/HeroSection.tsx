import { ChevronDown } from 'lucide-react';
import type { OpenStatusResult } from '../../shared/scheduleUtils';
import type { GeneralInfo } from '../../shared/types';

export function HeroSection({
  openStatus,
}: {
  generalInfo: GeneralInfo;
  openStatus: OpenStatusResult;
}) {
  const pillClasses = openStatus.isOpen
    ? 'bg-emerald-950/75 border-emerald-400/60 text-emerald-50 shadow-lg shadow-black/25'
    : openStatus.isExceptionalClosure
    ? 'bg-red-950/80 border-[#EB233C]/70 text-red-50 shadow-lg shadow-black/25'
    : 'bg-stone-900/80 border-amber-400/60 text-amber-50 shadow-lg shadow-black/25';

  const dotClasses = openStatus.isOpen
    ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]'
    : openStatus.isExceptionalClosure
    ? 'bg-[#EB233C] shadow-[0_0_10px_#EB233C]'
    : 'bg-amber-400 shadow-[0_0_8px_#fbbf24]';

  return (
    <section
      id="accueil"
      style={{ minHeight: 'calc(100svh - 60px)' }}
      className="relative flex flex-col justify-center overflow-hidden bg-[#161414] text-white"
    >
      <img
        src="./images/hero-bg.webp"
        alt="Pizzas artisanales La Pizz'à Jo"
        className="absolute inset-0 h-full w-full object-cover object-center"
        fetchPriority="high"
      />
      <div className="absolute inset-0 bg-black/72" />

      <div className="relative mx-auto w-full max-w-4xl px-4 py-16 text-center">
        <div
          className={`inline-flex items-center gap-2.5 rounded-full border backdrop-blur-md px-5 py-2 text-xs sm:text-sm font-semibold tracking-wide mb-9 ${pillClasses}`}
        >
          <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotClasses}`} />
          <span>{openStatus.label}</span>
        </div>

        <h1 className="font-script text-4xl sm:text-6xl lg:text-[68px] font-normal leading-tight mb-11">
          Bienvenue à la <span className="text-[#EB233C]">Pizz’à Jo</span>
        </h1>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <a
            href="#carte"
            className="inline-flex items-center justify-center rounded-full border border-white/35 px-9 py-3 text-sm sm:text-base font-normal tracking-wide text-white hover:bg-white hover:text-[#242424] transition"
          >
            Voir la Carte
          </a>
          <a
            href="#distributeur"
            className="inline-flex items-center justify-center rounded-full bg-[#EB233C] px-9 py-3 text-sm sm:text-base font-medium tracking-wide text-white hover:bg-[#d11d34] transition"
          >
            Distributeur 24h/24
          </a>
        </div>
      </div>

      <a
        href="#carte"
        aria-label="Défiler vers la carte"
        className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full p-2 text-white/50 hover:text-white transition"
      >
        <ChevronDown className="h-6 w-6" />
      </a>
    </section>
  );
}
