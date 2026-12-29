import { ChevronDown, Info } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { OpenStatusResult } from '../../shared/scheduleUtils';
import type { DistributorStatusMode } from '../../shared/types';

function MaintenanceInfo({ message }: { message: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!button.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label="Détails de la maintenance du distributeur"
        aria-expanded={open}
        aria-controls={id}
        className="relative shrink-0 cursor-pointer rounded-full after:absolute after:-inset-2 hover:text-white"
        onClick={() => setOpen(!open)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}
      >
        <Info aria-hidden="true" className="size-4 sm:size-5" />
      </button>
      <span
        id={id}
        hidden={!open}
        className="absolute right-0 top-full z-10 mt-2 w-72 max-w-[calc(100vw-3rem)] rounded-lg bg-white px-4 py-3 text-left text-sm font-medium normal-case tracking-normal text-stone-800 shadow-lg"
      >
        {message}
      </span>
    </>
  );
}

function HeroStatus({ name, label, mobileLabel, detail, color, info }: {
  name: string;
  label: string;
  mobileLabel?: string;
  detail?: string;
  color: string;
  info?: string;
}) {
  return (
    <div role="status" aria-label={name} className="row-span-3 grid grid-rows-subgrid px-1.5 sm:px-5">
      <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/85 sm:text-sm">{name}</span>
      <div className={`relative flex items-center justify-center gap-1 text-[clamp(0.8125rem,4vw,1.125rem)] font-bold uppercase sm:gap-2.5 sm:text-xl sm:tracking-wide lg:text-2xl ${color}`}>
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-current motion-safe:animate-pulse sm:size-2.5" />
        {mobileLabel && <span className="sm:hidden">{mobileLabel}</span>}
        <span className={mobileLabel ? 'hidden sm:inline' : 'whitespace-nowrap'}>{label}</span>
        {info && <MaintenanceInfo message={info} />}
      </div>
      {detail && <p className="text-balance text-[13px] leading-snug sm:text-base">{detail}</p>}
    </div>
  );
}

function buttonClasses(highlighted: boolean) {
  const style = highlighted
    ? 'border-transparent bg-[#EB233C] font-medium hover:bg-[#d11d34]'
    : 'border-white/35 font-normal hover:bg-white hover:text-[#242424]';
  return `inline-flex items-center justify-center rounded-full border px-9 py-3 text-sm sm:text-base tracking-wide text-white transition ${style}`;
}

export function HeroSection({
  openStatus,
  distributorStatusMode,
  distributorStatusText,
  maintenanceMessage,
}: {
  openStatus: OpenStatusResult;
  distributorStatusMode: DistributorStatusMode;
  distributorStatusText: string;
  maintenanceMessage?: string;
}) {
  const distributorColor = {
    available: 'text-emerald-300',
    maintenance: 'text-amber-300',
    closed: 'text-red-300',
  }[distributorStatusMode];
  const statusColor = openStatus.isOpen
    ? 'text-emerald-300'
    : openStatus.isExceptionalClosure
    ? 'text-red-300'
    : 'text-amber-300';

  return (
    <section
      style={{ minHeight: 'calc(100svh - var(--nav-height))' }}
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
        <h1 className="font-script text-4xl sm:text-6xl lg:text-[68px] font-normal leading-tight mb-11">
          Bienvenue à la <span className="text-[#EB233C]">Pizz’à Jo</span>
        </h1>

        <div className="mx-auto mb-9 grid max-w-2xl grid-cols-2 grid-rows-[auto_auto_auto] gap-y-1 divide-x divide-white/30 sm:gap-y-1.5">
          <HeroStatus
            name="Pizzeria"
            label={openStatus.isOpen ? 'Ouverte' : 'Fermée'}
            detail={openStatus.detail}
            color={statusColor}
          />
          <HeroStatus
            name="Distributeur"
            label={distributorStatusText}
            mobileLabel={distributorStatusMode === 'maintenance' ? 'Maintenance' : undefined}
            detail={distributorStatusMode === 'available' ? 'Disponible 24h/24' : undefined}
            color={distributorColor}
            info={distributorStatusMode === 'maintenance' ? maintenanceMessage : undefined}
          />
        </div>

        <div className="mx-auto grid max-w-2xl justify-items-center gap-y-4 sm:grid-cols-2">
          <a
            href="#carte"
            className={buttonClasses(openStatus.isOpen)}
          >
            Voir la Carte
          </a>
          <a
            href="#distributeur"
            className={buttonClasses(!openStatus.isOpen && distributorStatusMode === 'available')}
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
