import { useState } from 'react';
import { AlertTriangle, CalendarClock, Info, Sparkles, Store, X } from 'lucide-react';
import type { BannerVisualTone, RenderedStatusBanner } from '../../shared/statusEngine';

const STYLE_BY_TONE: Record<
  BannerVisualTone,
  { bg: string; badge: string; icon: typeof Info }
> = {
  alert: {
    bg: 'bg-gradient-to-r from-red-800 via-red-700 to-red-800 text-white',
    badge: 'bg-white/20 text-white',
    icon: AlertTriangle,
  },
  warning: {
    bg: 'bg-gradient-to-r from-amber-700 via-amber-600 to-orange-700 text-white',
    badge: 'bg-white/20 text-white',
    icon: CalendarClock,
  },
  highlight: {
    bg: 'bg-gradient-to-r from-orange-600 via-red-600 to-amber-600 text-white',
    badge: 'bg-white/20 text-white',
    icon: Sparkles,
  },
  positive: {
    bg: 'bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 text-white',
    badge: 'bg-white/20 text-white',
    icon: CalendarClock,
  },
  dark: {
    bg: 'bg-gradient-to-r from-zinc-900 via-stone-800 to-zinc-900 text-white border-b border-red-500/40',
    badge: 'bg-red-600 text-white',
    icon: Store,
  },
  info: {
    bg: 'bg-gradient-to-r from-stone-900 via-stone-800 to-stone-900 text-white',
    badge: 'bg-white/15 text-stone-100',
    icon: Info,
  },
};

export function StatusBannerStrip({
  banner,
  previewMode = false,
  onDismiss,
}: {
  banner: RenderedStatusBanner;
  previewMode?: boolean;
  onDismiss?: () => void;
}) {
  const theme = STYLE_BY_TONE[banner.tone] ?? STYLE_BY_TONE.info;
  const Icon = theme.icon;
  const showDismiss = !previewMode && Boolean(onDismiss);

  return (
    <div
      className={`relative ${theme.bg} py-2.5 sm:py-3 shadow-sm ${
        previewMode ? 'rounded-xl px-4' : showDismiss ? 'pl-3.5 pr-14 sm:px-14' : 'px-4'
      }`}
    >
      <div className="mx-auto flex max-w-5xl items-center justify-start sm:justify-center gap-2.5 text-xs sm:text-sm">
        <span
          className={`inline-flex items-center justify-center rounded-full p-1.5 shrink-0 ${theme.badge}`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <p className="min-w-0 leading-snug break-words [overflow-wrap:anywhere]">
          <strong className="font-bold mr-1.5">{banner.title} :</strong>
          <span className="opacity-95">{banner.message}</span>
          {banner.ctaLabel && banner.ctaTarget && (
            <a
              href={previewMode ? undefined : banner.ctaTarget}
              onClick={previewMode ? (e) => e.preventDefault() : undefined}
              className="ml-2 inline-block underline font-semibold hover:opacity-85 cursor-pointer"
            >
              {banner.ctaLabel} →
            </a>
          )}
        </p>
      </div>

      {showDismiss && (
        <>
          {/* Mobile : zone tactile pleine hauteur à droite sans bordure visuelle */}
          <button
            type="button"
            onClick={onDismiss}
            aria-label={`Fermer le message ${banner.title}`}
            className="sm:hidden absolute inset-y-0 right-0 flex w-11 items-center justify-center text-white/90 active:bg-white/15 transition"
          >
            <X className="h-5 w-5" strokeWidth={2.2} />
          </button>

          {/* PC : croix centrée verticalement sans bordure ni fond, avec large zone cliquable invisible tout autour */}
          <button
            type="button"
            onClick={onDismiss}
            aria-label={`Fermer le message ${banner.title}`}
            title="Fermer"
            className="hidden sm:flex absolute inset-y-0 right-0 w-14 items-center justify-center text-white/75 hover:text-white transition cursor-pointer"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </>
      )}
    </div>
  );
}

export function AnnouncementsBar({ banners }: { banners: RenderedStatusBanner[] }) {
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());

  const visibleBanners = banners.filter((b) => !dismissedIds.has(b.id));
  if (visibleBanners.length === 0) return null;

  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  return (
    <div className="divide-y divide-white/15 shadow-lg">
      {visibleBanners.map((banner) => (
        <StatusBannerStrip
          key={banner.id}
          banner={banner}
          onDismiss={banner.dismissible !== false ? () => handleDismiss(banner.id) : undefined}
        />
      ))}
    </div>
  );
}
