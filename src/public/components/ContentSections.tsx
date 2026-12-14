import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Navigation, Phone, Star, X } from 'lucide-react';
import { formatHolidayHoursSummary, formatTimeSlot } from '../../shared/scheduleUtils';
import { STATIC_STORY_CONTENT } from '../../shared/staticContent';
import { formatDateStrShortFrench, type UpcomingOpenHoliday } from '../../shared/statusEngine';
import type { ContactInfo, DaySchedule } from '../../shared/types';
import { BrandLogo } from '../../shared/BrandLogo';

const GALLERY_IMAGES = [
  { src: '/images/galerie-1.webp', alt: 'Pizzas artisanales La Pizz’à Jo fraîchement sorties du four' },
  { src: '/images/galerie-2.webp', alt: 'Préparation artisanale à La Pizz’à Jo' },
  { src: '/images/galerie-3.webp', alt: 'Savoir-faire et garnitures généreuses La Pizz’à Jo' },
  { src: '/images/galerie-4.webp', alt: 'Intérieur et ambiance conviviale de La Pizz’à Jo' },
];

export function GallerySection() {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  return (
    <section id="apercu" className="py-14 sm:py-20 px-4 bg-white border-y border-stone-200/80">
      <div className="mx-auto max-w-6xl">
        <div className="text-center max-w-xl mx-auto mb-10">
          <span className="inline-block rounded-full bg-amber-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-800 mb-2">
            En images
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-stone-900">Un Aperçu de la Pizzeria</h2>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {GALLERY_IMAGES.map((img, idx) => (
            <button
              key={img.src}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="group relative aspect-4/3 overflow-hidden rounded-2xl bg-stone-100 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-red-600"
            >
              <img
                src={img.src}
                alt={img.alt}
                loading="lazy"
                className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition" />
            </button>
          ))}
        </div>
      </div>

      {lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxIdx(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25"
            aria-label="Fermer l’aperçu"
          >
            <X className="h-6 w-6" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIdx((lightboxIdx - 1 + GALLERY_IMAGES.length) % GALLERY_IMAGES.length);
            }}
            className="absolute left-3 sm:left-6 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25"
            aria-label="Photo précédente"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>

          <img
            src={GALLERY_IMAGES[lightboxIdx].src}
            alt={GALLERY_IMAGES[lightboxIdx].alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
          />

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIdx((lightboxIdx + 1) % GALLERY_IMAGES.length);
            }}
            className="absolute right-3 sm:right-6 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25"
            aria-label="Photo suivante"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>
      )}
    </section>
  );
}

export function StorySection() {
  return (
    <section id="histoire" className="py-16 sm:py-20 px-4">
      <div className="mx-auto max-w-5xl">
        <div className="rounded-3xl bg-white border border-stone-200/90 p-6 sm:p-10 lg:p-12 shadow-xs">
          <div className="grid gap-8 md:grid-cols-12 items-center">
            <div className="md:col-span-8">
              <span className="inline-block rounded-full bg-red-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-red-700 mb-3">
                Depuis 1471… ou presque !
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-stone-900 mb-5">
                {STATIC_STORY_CONTENT.title}
              </h2>
              <div className="space-y-4 text-sm sm:text-base text-stone-700 leading-relaxed">
                {STATIC_STORY_CONTENT.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </div>
            <div className="md:col-span-4 flex justify-center">
              <div className="rounded-3xl bg-[#faf7f2] border border-stone-200 p-6 text-center max-w-[240px]">
                <img
                  src="/images/jo-moustache.webp"
                  alt="Jo DeStLo et sa célèbre moustache"
                  loading="lazy"
                  className="w-full h-auto object-contain mx-auto"
                />
                <p className="mt-3 text-xs font-bold uppercase tracking-wider text-stone-500">
                  Jo DeStLo • L’ancêtre légendaire
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ReviewsSection({ uuid }: { uuid: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoadWidget, setShouldLoadWidget] = useState(false);

  useEffect(() => {
    if (!uuid || !containerRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldLoadWidget(true);
          obs.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, [uuid]);

  useEffect(() => {
    if (!shouldLoadWidget || !uuid) return;
    const existing = document.querySelector('script[src="https://grwapi.net/widget.min.js"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://grwapi.net/widget.min.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, [shouldLoadWidget, uuid]);

  return (
    <section id="avis" ref={containerRef} className="py-14 sm:py-20 px-4 bg-white border-t border-stone-200/80">
      <div className="mx-auto max-w-5xl">
        <div className="text-center max-w-xl mx-auto mb-8">
          <div className="inline-flex items-center gap-1 text-amber-500 mb-2">
            <Star className="h-5 w-5 fill-current" />
            <Star className="h-5 w-5 fill-current" />
            <Star className="h-5 w-5 fill-current" />
            <Star className="h-5 w-5 fill-current" />
            <Star className="h-5 w-5 fill-current" />
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-stone-900 mb-2">Nos Avis Clients</h2>
          <p className="text-sm sm:text-base text-stone-600">
            Votre satisfaction est notre plus belle récompense depuis 2008.
          </p>
        </div>

        {uuid && (
          <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 sm:p-6 min-h-[140px]">
            {shouldLoadWidget ? (
              <div
                className="review-widget_net"
                data-uuid={uuid}
                data-template="9"
                data-filter=""
                data-lang="fr"
                data-theme="light"
              />
            ) : (
              <p className="text-center text-sm text-stone-500 py-8">Chargement des avis Google…</p>
            )}
          </div>
        )}

        <div className="mt-6 text-center">
          <a
            href="https://www.google.com/maps/place/La+Pizz'%C3%A0+Jo/@45.7390772,4.4660752,19z"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-bold text-stone-800 hover:bg-stone-50 transition"
          >
            <span>Voir ou laisser un avis sur Google</span>
            <ExternalLink className="h-4 w-4 text-stone-500" />
          </a>
        </div>
      </div>
    </section>
  );
}

export function ScheduleContactSection({
  schedule,
  contact,
  currentDayIndex,
  upcomingOpenHolidays = [],
}: {
  schedule: DaySchedule[];
  contact: ContactInfo;
  currentDayIndex: number;
  upcomingOpenHolidays?: UpcomingOpenHoliday[];
}) {
  const cleanTel = `tel:${contact.phone.replace(/\s+/g, '')}`;

  return (
    <section id="horaires" className="py-16 sm:py-20 px-4 bg-[#faf7f2] border-t border-stone-200">
      <div id="contact" className="mx-auto max-w-6xl">
        <div className="text-center max-w-xl mx-auto mb-12">
          <span className="inline-block rounded-full bg-red-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-red-700 mb-2">
            Infos Pratiques
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-stone-900">Horaires & Nous Trouver</h2>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Horaires de la pizzeria */}
          <div className="lg:col-span-5 rounded-3xl bg-white border border-stone-200 p-6 sm:p-8 shadow-xs">
            <h3 className="text-xl font-black text-stone-900 mb-1">Horaires de la Pizzeria</h3>
            <p className="text-xs sm:text-sm text-stone-500 mb-5">
              En dehors de ces horaires, le distributeur juste à côté vous accueille 24h/24 et 7j/7.
            </p>

            <div className="divide-y divide-stone-100">
              {schedule.map((day) => {
                const isToday = day.dayIndex === currentDayIndex;
                return (
                  <div
                    key={day.dayIndex}
                    className={`flex items-center justify-between py-2.5 px-2.5 rounded-xl text-sm ${
                      isToday ? 'bg-red-50/90 font-bold text-stone-950' : 'text-stone-700'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span>{day.dayName}</span>
                      {isToday && (
                        <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
                          Aujourd’hui
                        </span>
                      )}
                    </span>

                    {day.closed ? (
                      <span className="text-stone-400 font-medium">Fermé</span>
                    ) : (
                      <span className="text-right tabular-nums">
                        {day.lunch && <span>{formatTimeSlot(day.lunch)}</span>}
                        {day.lunch && day.dinner && <span className="mx-1.5 text-stone-300">•</span>}
                        {day.dinner && <span>{formatTimeSlot(day.dinner)}</span>}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {upcomingOpenHolidays.length > 0 && (
              <div className="mt-4 rounded-2xl border border-amber-200/90 bg-amber-50/75 px-3.5 py-3 space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
                  Ouverture exceptionnelle (jour férié)
                </p>
                {upcomingOpenHolidays.map((h) => {
                  const hours = formatHolidayHoursSummary(h.lunch, h.dinner);
                  return (
                    <div
                      key={`${h.id}-${h.dateStr}`}
                      className="flex items-center justify-between gap-2 text-xs font-bold text-stone-900"
                    >
                      <span>
                        {h.label} ({h.isToday ? 'Aujourd’hui' : `Le ${formatDateStrShortFrench(h.dateStr)}`})
                      </span>
                      <span className="text-right text-amber-900">
                        {hours || 'Ouvert'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Coordonnées + Carte Google Maps */}
          <div className="lg:col-span-7 flex flex-col justify-between rounded-3xl bg-white border border-stone-200 p-6 sm:p-8 shadow-xs">
            <div className="grid gap-4 sm:grid-cols-2 mb-6">
              <div className="rounded-2xl bg-stone-50 border border-stone-200/70 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-1">Adresse</p>
                <p className="font-bold text-stone-900">{contact.addressLine1}</p>
                <p className="text-sm text-stone-600">{contact.addressLine2}</p>
                <a
                  href={contact.mapsDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:text-red-700"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Ouvrir l’itinéraire GPS
                </a>
              </div>

              <div className="rounded-2xl bg-stone-900 text-white p-4 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-1">
                    Commandes par téléphone
                  </p>
                  <p className="text-2xl font-black text-white">{contact.phone}</p>
                </div>
                <a
                  href={cleanTel}
                  className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-500 transition"
                >
                  <Phone className="h-4 w-4" />
                  Appeler maintenant
                </a>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 h-64 sm:h-72">
              <iframe
                title="Carte Google Maps La Pizz'à Jo"
                src={contact.mapsEmbedUrl}
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer({ contact }: { contact: ContactInfo }) {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-[#141211] text-stone-400 border-t border-white/10 pb-20 sm:pb-10 pt-10 px-4">
      <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm">
        <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
          <BrandLogo />
          <span className="hidden sm:inline text-stone-600">•</span>
          <span>
            {contact.addressLine1}, {contact.addressLine2}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span>© {year} La Pizz’à Jo • Thomas W. & Loïc P.</span>
          <a
            href="/admin/"
            className="text-stone-500 hover:text-stone-300 underline decoration-stone-700 underline-offset-4"
          >
            Administration
          </a>
        </div>
      </div>
    </footer>
  );
}
