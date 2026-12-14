import { Phone, Pizza, Store } from 'lucide-react';
import type { OpenStatusResult } from '../../shared/scheduleUtils';
import type { GeneralInfo } from '../../shared/types';

export function HeroSection({
  generalInfo,
  openStatus,
}: {
  generalInfo: GeneralInfo;
  openStatus: OpenStatusResult;
}) {
  const cleanTel = `tel:${generalInfo.contact.phone.replace(/\s+/g, '')}`;

  return (
    <section id="accueil" className="relative overflow-hidden bg-[#141211] text-white">
      <img
        src="/images/hero-bg.webp"
        alt="Pizzas artisanales La Pizz'à Jo"
        className="absolute inset-0 h-full w-full object-cover opacity-35 scale-105"
        fetchPriority="high"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#141211]/80 via-[#141211]/75 to-[#141211]" />

      <div className="relative mx-auto max-w-6xl px-4 pt-12 pb-16 sm:pt-20 sm:pb-24">
        <div className="max-w-3xl">
          <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-white/10 backdrop-blur-md border border-white/15 px-3.5 py-1.5 text-xs sm:text-sm mb-6">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                openStatus.isOpen
                  ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]'
                  : openStatus.isExceptionalClosure
                  ? 'bg-red-500'
                  : 'bg-amber-400'
              }`}
            />
            <span className="font-bold text-white">{openStatus.label}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08] mb-5">
            L’authenticité d’une vraie pizza artisanale à{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-red-500 to-amber-400">
              Saint-Laurent-de-Chamousset
            </span>
          </h1>

          <p className="text-base sm:text-lg text-stone-200 leading-relaxed max-w-2xl mb-8">
            À votre service depuis 2008 : des pizzas généreuses préparées avec passion en pizzeria,
            et désormais disponibles <strong className="text-white">24h/24 et 7j/7</strong> dans notre distributeur
            artisanal installé juste à côté !
          </p>

          <div className="flex flex-col sm:flex-row flex-wrap gap-3">
            <a
              href="#carte"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-red-600 px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-red-950/50 hover:bg-red-500 transition"
            >
              <Pizza className="h-5 w-5" />
              Découvrir la Carte
            </a>
            <a
              href={cleanTel}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white text-stone-900 px-6 py-3.5 text-base font-bold shadow-md hover:bg-stone-100 transition"
            >
              <Phone className="h-5 w-5 text-red-600" />
              {generalInfo.contact.phone}
            </a>
            <a
              href="#distributeur"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/10 border border-white/20 px-6 py-3.5 text-base font-semibold text-white hover:bg-white/20 transition"
            >
              <Store className="h-5 w-5 text-amber-400" />
              Distributeur 24h/24
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
