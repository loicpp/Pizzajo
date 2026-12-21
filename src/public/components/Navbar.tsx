import { useState } from 'react';
import { Menu, Phone, X } from 'lucide-react';
import { formatPhoneForDisplay, toTelHref } from '../../shared/textFormat';

const NAV_LINKS = [
  { href: '#accueil', label: 'Accueil' },
  { href: '#carte', label: 'Carte' },
  { href: '#distributeur', label: 'Distributeur 24/7' },
  { href: '#apercu', label: 'Aperçu' },
  { href: '#avis', label: 'Avis' },
  { href: '#horaires', label: 'Horaires' },
  { href: '#histoire', label: 'Histoire' },
  { href: '#contact', label: 'Contact' },
];

export function Navbar({ phone }: { phone: string }) {
  const [open, setOpen] = useState(false);
  const displayPhone = formatPhoneForDisplay(phone);
  const cleanTel = toTelHref(displayPhone);

  return (
    <header className="relative z-50 h-[var(--nav-height)] bg-[#1C1917]/95 backdrop-blur-md border-b border-white/10 text-stone-200">
      <div className="relative mx-auto flex h-full max-w-5xl items-center justify-between px-3.5 sm:px-6">
        <a
          href="#accueil"
          className="font-script text-xl sm:text-[27px] text-white hover:text-[#EB233C] transition leading-none focus:outline-none"
        >
          Pizz’à Jo
        </a>

        {/* Bouton d'appel parfaitement centré au milieu de la barre sur mobile & tablette */}
        <a
          href={cleanTel}
          aria-label={`Appeler le ${displayPhone}`}
          className="lg:hidden absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 rounded-full bg-[#EB233C] px-3.5 sm:px-4 py-2 text-[13px] sm:text-sm font-bold tracking-wide text-white shadow-sm active:scale-95 hover:bg-[#d11d34] transition whitespace-nowrap"
        >
          <Phone className="h-4 w-4 shrink-0" />
          <span className="tabular-nums">{displayPhone}</span>
        </a>

        <nav className="hidden lg:flex items-center gap-6" aria-label="Navigation principale">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="py-1 text-sm font-normal tracking-wide text-stone-200 border-b-2 border-transparent hover:border-[#EB233C] hover:text-white transition"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden lg:flex items-center">
          <a
            href={cleanTel}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-4 py-1.5 text-xs font-medium tracking-wide text-white hover:bg-[#EB233C] hover:border-[#EB233C] transition"
          >
            <Phone className="h-3.5 w-3.5" />
            <span className="tabular-nums">{displayPhone}</span>
          </a>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="lg:hidden inline-flex items-center justify-center rounded-lg p-2 text-white/90 hover:bg-white/10"
          aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={open}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <nav
          className="absolute top-full inset-x-0 z-50 lg:hidden max-h-[calc(100dvh-100%)] overflow-y-auto overscroll-contain border-t border-white/10 bg-[#171412]/98 backdrop-blur-md px-6 py-5 space-y-2 shadow-2xl"
          aria-label="Menu mobile"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block py-2 text-base font-normal text-white/90 hover:text-[#EB233C] transition"
            >
              {link.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
