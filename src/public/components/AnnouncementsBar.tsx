import { AlertTriangle, CalendarClock, Info, Sparkles, Store } from 'lucide-react';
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
}: {
  banner: RenderedStatusBanner;
  previewMode?: boolean;
}) {
  const theme = STYLE_BY_TONE[banner.tone] ?? STYLE_BY_TONE.info;
  const Icon = theme.icon;

  return (
    <div
      className={`${theme.bg} px-4 py-2.5 shadow-sm ${
        previewMode ? 'rounded-xl' : ''
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-start sm:items-center justify-between gap-3">
        <div className="flex min-w-0 items-start sm:items-center gap-2.5 text-xs sm:text-sm">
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
      </div>
    </div>
  );
}

export function AnnouncementsBar({ banners }: { banners: RenderedStatusBanner[] }) {
  if (banners.length === 0) return null;

  return (
    <div className="divide-y divide-white/15 shadow-md">
      {banners.map((banner) => (
        <StatusBannerStrip key={banner.id} banner={banner} />
      ))}
    </div>
  );
}
