import { useState } from 'react';
import { Menu, Phone, Pizza, Store, X } from 'lucide-react';
import { BrandLogo } from '../../shared/BrandLogo';

const NAV_LINKS = [
  { href: '#accueil', label: 'Accueil' },
  { href: '#carte', label: 'La Carte' },
  { href: '#distributeur', label: 'Distributeur 24/7', highlight: true },
  { href: '#apercu', label: 'Aperçu' },
  { href: '#histoire', label: 'Histoire' },
  { href: '#avis', label: 'Avis' },
  { href: '#horaires', label: 'Horaires & Contact' },
];

export function Navbar({ phone }: { phone: string }) {
  const [open, setOpen] = useState(false);
  const cleanTel = `tel:${phone.replace(/\s+/g, '')}`;

  return (
    <header className="bg-[#141211]/95 backdrop-blur-md border-b border-white/10 text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <a href="#accueil" className="focus:outline-none">
          <BrandLogo />
        </a>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Navigation principale">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                link.highlight
                  ? 'bg-red-600/15 text-red-400 hover:bg-red-600/25 border border-red-500/30 font-semibold'
                  : 'text-stone-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden sm:flex items-center gap-2.5">
          <a
            href={cleanTel}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-red-500 transition"
          >
            <Phone className="h-4 w-4" />
            <span>{phone}</span>
          </a>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="lg:hidden inline-flex items-center justify-center rounded-xl p-2 text-stone-200 hover:bg-white/10"
          aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={open}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <nav
          className="lg:hidden border-t border-white/10 bg-[#181615] px-4 py-3 space-y-1"
          aria-label="Menu mobile"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className={`block rounded-xl px-3.5 py-2.5 text-base font-medium ${
                link.highlight
                  ? 'bg-red-600/20 text-red-300 font-semibold'
                  : 'text-stone-100 hover:bg-white/10'
              }`}
            >
              {link.label}
            </a>
          ))}
          <a
            href={cleanTel}
            onClick={() => setOpen(false)}
            className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-base font-bold text-white"
          >
            <Phone className="h-4 w-4" />
            Commander : {phone}
          </a>
        </nav>
      )}
    </header>
  );
}

export function MobileActionDock({ phone }: { phone: string }) {
  const cleanTel = `tel:${phone.replace(/\s+/g, '')}`;
  return (
    <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-[#141211]/95 backdrop-blur-md border-t border-white/15 px-3 py-2 shadow-2xl">
      <div className="grid grid-cols-3 gap-2">
        <a
          href="#carte"
          className="flex flex-col items-center justify-center rounded-xl bg-white/10 py-2 text-xs font-semibold text-stone-100 active:scale-95 transition"
        >
          <Pizza className="h-4 w-4 mb-0.5 text-amber-400" />
          La Carte
        </a>
        <a
          href="#distributeur"
          className="flex flex-col items-center justify-center rounded-xl bg-white/10 py-2 text-xs font-semibold text-stone-100 active:scale-95 transition"
        >
          <Store className="h-4 w-4 mb-0.5 text-red-400" />
          Distributeur 24/7
        </a>
        <a
          href={cleanTel}
          className="flex flex-col items-center justify-center rounded-xl bg-red-600 py-2 text-xs font-bold text-white shadow-md active:scale-95 transition"
        >
          <Phone className="h-4 w-4 mb-0.5" />
          Appeler
        </a>
      </div>
    </div>
  );
}
