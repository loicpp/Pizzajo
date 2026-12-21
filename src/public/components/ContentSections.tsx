import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Navigation, Phone, X } from 'lucide-react';
import { formatHolidayHoursSummary, formatTimeSlot } from '../../shared/scheduleUtils';
import { STATIC_STORY_CONTENT } from '../../shared/staticContent';
import {
  formatDateStrShortFrench,
  type UpcomingDayClosure,
  type UpcomingOpenHoliday,
  type UpcomingSpecialHours,
} from '../../shared/statusEngine';
import { formatPhoneForDisplay, toTelHref } from '../../shared/textFormat';
import type { ContactInfo, DaySchedule } from '../../shared/types';

const GALLERY_IMAGES = [
  { src: './images/galerie-1.webp', alt: 'Pizzas artisanales La Pizz’à Jo fraîchement sorties du four' },
  { src: './images/galerie-2.webp', alt: 'Préparation artisanale à La Pizz’à Jo' },
  { src: './images/galerie-3.webp', alt: 'Savoir-faire et garnitures généreuses La Pizz’à Jo' },
  { src: './images/galerie-4.webp', alt: 'Intérieur et ambiance conviviale de La Pizz’à Jo' },
];

export function GallerySection() {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  return (
    <section id="apercu" className="bg-white py-20 sm:py-28 px-4 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="text-center mb-14">
          <h2 className="section-heading text-3xl sm:text-4xl text-[#242424]">Un Aperçu</h2>
        </div>

        <div className="grid sm:grid-cols-2 gap-6 sm:gap-8">
          {GALLERY_IMAGES.map((img, idx) => (
            <button
              key={img.src}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="group relative aspect-4/3 overflow-hidden rounded-xl bg-stone-100 focus:outline-none focus:ring-2 focus:ring-[#EB233C]"
            >
              <img
                src={img.src}
                alt={img.alt}
                loading="lazy"
                className="h-full w-full object-cover group-hover:opacity-90 transition duration-300"
              />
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
            className="max-h-[85vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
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

export function ReviewsSection({ uuid }: { uuid: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoadWidget, setShouldLoadWidget] = useState(false);

  useEffect(() => {
    if (!uuid || !containerRef.current || typeof IntersectionObserver === 'undefined') return;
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
    <section id="avis" ref={containerRef} className="bg-[#FAF8F6] py-20 sm:py-28 px-4 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="text-center mb-12">
          <h2 className="section-heading text-3xl sm:text-4xl text-[#242424]">Nos Avis</h2>
        </div>

        {uuid && (
          <div className="min-h-[120px]">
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
              <p className="text-center text-sm font-light text-stone-500 py-8">
                Chargement des avis…
              </p>
            )}
          </div>
        )}

        <div className="mt-8 text-center">
          <a
            href="https://www.google.com/maps/place/La+Pizz'%C3%A0+Jo/@45.7390772,4.4660752,19z"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-[#EB233C] px-7 py-2.5 text-sm font-medium text-white hover:bg-[#d11d34] transition"
          >
            <span>Voir ou laisser un avis sur Google</span>
            <ExternalLink className="h-4 w-4" />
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
  upcomingSpecialHours = [],
  upcomingClosuresByDayIndex = {},
}: {
  schedule: DaySchedule[];
  contact: ContactInfo;
  currentDayIndex: number;
  upcomingOpenHolidays?: UpcomingOpenHoliday[];
  upcomingSpecialHours?: UpcomingSpecialHours[];
  upcomingClosuresByDayIndex?: Record<number, UpcomingDayClosure>;
}) {
  const displayPhone = formatPhoneForDisplay(contact.phone);
  const cleanTel = toTelHref(displayPhone);

  return (
    <section id="horaires" className="bg-white py-20 sm:py-28 px-4 sm:px-6">
      <div className="mx-auto max-w-5xl grid gap-16 lg:grid-cols-12 items-start">
        {/* Colonne Horaires */}
        <div className="lg:col-span-5">
          <div className="mb-8">
            <h2 className="section-heading text-3xl sm:text-4xl text-[#242424]">Nos Horaires</h2>
          </div>

          <div className="divide-y divide-stone-100">
            {schedule.map((day) => {
              const isToday = day.dayIndex === currentDayIndex;
              const exceptionalClosure = !day.closed
                ? upcomingClosuresByDayIndex[day.dayIndex]
                : undefined;

              return (
                <div
                  key={day.dayIndex}
                  className={`py-3 text-sm sm:text-base ${
                    isToday ? 'font-semibold text-[#242424]' : 'font-light text-stone-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2">
                      <span>{day.dayName}</span>
                      {isToday && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#EB233C]" title="Aujourd’hui" />
                      )}
                    </span>

                    {day.closed ? (
                      <span className="text-stone-400">Fermé</span>
                    ) : (
                      <span
                        className={`text-right tabular-nums ${
                          exceptionalClosure ? 'text-stone-400' : ''
                        }`}
                      >
                        {day.lunch && <span>{formatTimeSlot(day.lunch)}</span>}
                        {day.lunch && day.dinner && (
                          <span className="mx-2 text-stone-300">·</span>
                        )}
                        {day.dinner && <span>{formatTimeSlot(day.dinner)}</span>}
                      </span>
                    )}
                  </div>

                  {exceptionalClosure && (
                    <p className="mt-1 text-right text-xs font-medium text-[#EB233C]">
                      {exceptionalClosure.isToday
                        ? 'Fermé exceptionnellement aujourd’hui'
                        : `Fermé exceptionnellement le ${formatDateStrShortFrench(
                            exceptionalClosure.dateStr
                          )}`}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {(upcomingOpenHolidays.length > 0 || upcomingSpecialHours.length > 0) && (
            <div className="mt-5 rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-3 space-y-2">
              {upcomingOpenHolidays.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-900">
                    Ouverture exceptionnelle (jour férié)
                  </p>
                  {upcomingOpenHolidays.map((h) => {
                    const hours = formatHolidayHoursSummary(h.lunch, h.dinner);
                    return (
                      <div
                        key={`${h.id}-${h.dateStr}`}
                        className="flex items-center justify-between gap-2 text-xs sm:text-sm font-medium text-[#242424]"
                      >
                        <span>
                          {h.label} ({h.isToday ? 'Aujourd’hui' : `Le ${formatDateStrShortFrench(h.dateStr)}`})
                        </span>
                        <span className="text-right text-amber-900">{hours || 'Ouvert'}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {upcomingSpecialHours.length > 0 && (
                <div className={`space-y-1.5 ${upcomingOpenHolidays.length > 0 ? 'pt-2 border-t border-amber-200/60' : ''}`}>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-900">
                    Ouverture / Horaires exceptionnels
                  </p>
                  {upcomingSpecialHours.map((s) => {
                    const hours = formatHolidayHoursSummary(s.lunch, s.dinner);
                    const dateLabel =
                      s.startDate === s.endDate
                        ? s.isToday
                          ? 'Aujourd’hui'
                          : `Le ${formatDateStrShortFrench(s.startDate)}`
                        : `Du ${formatDateStrShortFrench(s.startDate)} au ${formatDateStrShortFrench(s.endDate)}`;
                    return (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2 text-xs sm:text-sm font-medium text-[#242424]"
                      >
                        <span>
                          {s.label} ({dateLabel})
                        </span>
                        <span className="text-right text-amber-900">{hours || 'Ouvert'}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <p className="mt-6 text-xs sm:text-sm font-light text-stone-500">
            En dehors de ces horaires, le distributeur juste à côté reste ouvert 24h/24 et 7j/7.
          </p>
        </div>

        {/* Colonne Contact & Carte */}
        <div id="contact" className="lg:col-span-7 space-y-6">
          <div>
            <h2 className="section-heading text-3xl sm:text-4xl text-[#242424]">Nous Contacter</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <a
              href={cleanTel}
              className="group flex items-center gap-3.5 rounded-2xl border border-stone-200/90 bg-[#FAF8F6] p-4 sm:p-5 hover:border-[#EB233C]/50 hover:bg-white transition"
            >
              <span className="rounded-xl bg-[#EB233C]/10 p-3 text-[#EB233C] group-hover:bg-[#EB233C] group-hover:text-white transition shrink-0">
                <Phone className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Commander par téléphone
                </p>
                <p className="mt-0.5 text-lg font-bold text-[#242424] group-hover:text-[#EB233C] tabular-nums transition">
                  {displayPhone}
                </p>
              </div>
            </a>

            <a
              href={contact.mapsDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3.5 rounded-2xl border border-stone-200/90 bg-[#FAF8F6] p-4 sm:p-5 hover:border-[#EB233C]/50 hover:bg-white transition"
            >
              <span className="rounded-xl bg-[#1C1917]/10 p-3 text-[#1C1917] group-hover:bg-[#EB233C] group-hover:text-white transition shrink-0">
                <Navigation className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                  <span>Itinéraire GPS</span>
                  <ExternalLink className="h-3 w-3" />
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#242424] leading-snug">
                  {contact.addressLine1}
                </p>
                <p className="text-xs font-light text-stone-500 truncate">
                  {contact.addressLine2}
                </p>
              </div>
            </a>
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
    </section>
  );
}

export function StorySection() {
  return (
    <section id="histoire" className="bg-[#FAF8F6] py-20 sm:py-28 px-4 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="text-center mb-12">
          <h2 className="section-heading text-3xl sm:text-4xl text-[#242424]">
            {STATIC_STORY_CONTENT.title}
          </h2>
        </div>

        <div className="grid gap-10 md:grid-cols-12 items-center">
          <div className="md:col-span-8 space-y-4 text-sm sm:text-base font-light text-stone-700 leading-relaxed">
            {STATIC_STORY_CONTENT.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>

          <div className="md:col-span-4 flex justify-center">
            <img
              src="./images/jo-moustache.webp"
              alt="Jo DeStLo et sa célèbre moustache"
              loading="lazy"
              className="w-40 sm:w-48 h-auto object-contain opacity-90"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer({ contact }: { contact: ContactInfo }) {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-[#1C1917] text-stone-400 border-t border-white/10 py-4 px-3">
      <div className="mx-auto max-w-5xl flex flex-wrap items-center justify-center lg:justify-between gap-x-4 gap-y-1 text-[11px] sm:text-xs lg:text-sm font-light">
        <p className="text-center sm:text-left">
          <span className="block font-script text-base text-white sm:inline sm:mr-2.5">Pizz’à Jo</span>
          <span className="text-[11px] sm:text-sm">
            {contact.addressLine1}, <span className="inline-block">{contact.addressLine2}</span>
          </span>
        </p>

        <div className="flex flex-wrap justify-center items-center gap-x-2 sm:gap-x-4">
          <span>© {year} La Pizz’à Jo</span>
          <a
            href="./admin/"
            className="text-stone-500 hover:text-stone-200 transition"
          >
            Admin
          </a>
          <span className="text-[11px] whitespace-nowrap">
            Site réalisé par{' '}
            <a href="https://www.loicpp.fr" target="_blank" rel="noopener noreferrer"
              className="underline decoration-stone-600 underline-offset-2 hover:text-stone-200">
              Loïc P
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
