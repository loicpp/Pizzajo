import { CheckCircle2, Clock, CreditCard, MapPin, Wrench } from 'lucide-react';
import { STATIC_DISTRIBUTOR_CONTENT } from '../../shared/staticContent';
import type { DistributorStatusMode } from '../../shared/types';

export function DistributorSection({
  statusMode,
  statusText,
}: {
  statusMode: DistributorStatusMode;
  statusText: string;
}) {
  const statusColors =
    statusMode === 'available'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
      : 'bg-red-500/20 text-red-300 border-red-400/40';

  return (
    <section id="distributeur" className="bg-[#141211] text-white py-16 sm:py-24 px-4 overflow-hidden">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Colonne Photo réelle du distributeur */}
          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-md lg:max-w-none">
              <div className="absolute -inset-2 rounded-3xl bg-gradient-to-tr from-red-600/40 via-red-500/15 to-amber-500/30 blur-xl" />
              <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-stone-900 shadow-2xl">
                <img
                  src="/images/distributeur.webp"
                  srcSet="/images/distributeur-sm.webp 640w, /images/distributeur.webp 1200w"
                  sizes="(max-width: 768px) 92vw, 460px"
                  alt="Distributeur automatique de pizzas artisanales La Pizz'à Jo à Saint-Laurent-de-Chamousset"
                  loading="lazy"
                  className="w-full h-auto object-cover"
                />
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-4 sm:p-5">
                  <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${statusColors}`}>
                    {statusMode === 'maintenance' ? (
                      <Wrench className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                    <span>{statusText || STATIC_DISTRIBUTOR_CONTENT.badgeText}</span>
                  </div>
                  <p className="mt-2 text-xs sm:text-sm text-stone-200 flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-red-400 shrink-0" />
                    <span>{STATIC_DISTRIBUTOR_CONTENT.locationNote}</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Colonne Présentation épurée */}
          <div className="lg:col-span-7">
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white mb-3">
              {STATIC_DISTRIBUTOR_CONTENT.title}
            </h2>

            <p className="text-base sm:text-lg font-bold text-red-400 mb-4">
              « {STATIC_DISTRIBUTOR_CONTENT.subtitle} »
            </p>

            <p className="text-sm sm:text-base text-stone-300 leading-relaxed mb-7">
              {STATIC_DISTRIBUTOR_CONTENT.description}
            </p>

            {/* Points forts */}
            <div className="grid gap-3 sm:grid-cols-2 mb-6">
              {STATIC_DISTRIBUTOR_CONTENT.highlights.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2.5 rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-sm text-stone-100"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 px-4 py-2.5 text-xs sm:text-sm font-semibold text-stone-200">
              <CreditCard className="h-4 w-4 text-amber-400 shrink-0" />
              <span>Règlement uniquement par Carte Bancaire et Sans contact</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
