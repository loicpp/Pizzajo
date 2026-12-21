import { Clock, CreditCard, Lock, MapPin, Wrench } from 'lucide-react';
import { STATIC_DISTRIBUTOR_CONTENT } from '../../shared/staticContent';
import type { DistributorStatusMode } from '../../shared/types';

export function DistributorSection({
  statusMode,
  statusText,
}: {
  statusMode: DistributorStatusMode;
  statusText: string;
}) {
  const isAvailable = statusMode === 'available';

  return (
    <section id="distributeur" className="bg-[#FAF8F6] py-20 sm:py-28 px-4 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="grid gap-12 lg:gap-16 md:grid-cols-12 items-center">
          {/* Photo réelle du distributeur (responsive srcSet conservé) */}
          <div className="md:col-span-5">
            <div className="mx-auto max-w-sm overflow-hidden rounded-2xl shadow-md bg-white">
              <img
                src="./images/distributeur.webp"
                srcSet="./images/distributeur-sm.webp 640w, ./images/distributeur.webp 1200w"
                sizes="(max-width: 768px) 92vw, 400px"
                alt="Distributeur automatique de pizzas artisanales La Pizz'à Jo à Saint-Laurent-de-Chamousset"
                loading="lazy"
                className="w-full h-auto object-cover"
              />
            </div>
          </div>

          {/* Présentation épurée et aérée */}
          <div className="md:col-span-7 space-y-6">
            <div>
              <h2 className="section-heading text-3xl sm:text-4xl text-[#242424]">
                Distributeur 24h/24 & 7j/7
              </h2>
            </div>

            <div
              className={`inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm ${
                isAvailable
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#EB233C] text-white'
              }`}
            >
              {statusMode === 'maintenance' ? (
                <Wrench className="h-4 w-4 shrink-0" data-testid="icon-maintenance" />
              ) : statusMode === 'closed' ? (
                <Lock className="h-4 w-4 shrink-0" data-testid="icon-closed" />
              ) : (
                <>
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-200 shadow-[0_0_8px_#a7f3d0] shrink-0" />
                  <Clock className="h-4 w-4 shrink-0" data-testid="icon-available" />
                </>
              )}
              <span>{statusText || STATIC_DISTRIBUTOR_CONTENT.badgeText}</span>
            </div>

            <p className="text-base sm:text-lg text-[#242424] font-normal leading-relaxed">
              {STATIC_DISTRIBUTOR_CONTENT.description}
            </p>

            <p className="text-sm sm:text-base text-stone-600 font-light leading-relaxed">
              Disponibles <strong>chaudes en 3 minutes</strong> (réchauffées au four sur place) ou{' '}
              <strong>froides</strong> à cuire chez vous.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 text-xs sm:text-sm text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#EB233C] shrink-0" />
                <span>{STATIC_DISTRIBUTOR_CONTENT.locationNote}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CreditCard className="h-4 w-4 text-stone-400 shrink-0" />
                <span>Carte Bancaire & Sans contact</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
