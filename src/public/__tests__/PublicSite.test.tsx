import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../../shared/defaultCatalog';
import { computeOpenStatus } from '../../shared/scheduleUtils';
import { AnnouncementsBar } from '../components/AnnouncementsBar';
import { GallerySection, ScheduleContactSection } from '../components/ContentSections';
import { DistributorSection } from '../components/DistributorSection';
import { HeroSection } from '../components/HeroSection';
import { MenuSection } from '../components/MenuSection';
import { Navbar } from '../components/Navbar';

describe('Public site redesigned components', () => {
  it('Navbar renders brand, centered mobile call button, and toggles mobile menu', async () => {
    const user = userEvent.setup();
    render(<Navbar phone="04 72 19 66 37" />);

    expect(screen.getByText('Pizz’à Jo')).toBeInTheDocument();
    const mobileCallBtn = screen.getByRole('link', { name: /appeler le 04 72 19 66 37/i });
    expect(mobileCallBtn).toHaveAttribute('href', 'tel:0472196637');
    expect(screen.queryByLabelText('Menu mobile')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /ouvrir le menu/i }));
    expect(screen.getByLabelText('Menu mobile')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /fermer le menu/i }));
    expect(screen.queryByLabelText('Menu mobile')).not.toBeInTheDocument();
  });

  it.each([
    [true, 'available', '#carte'],
    [true, 'maintenance', '#carte'],
    [true, 'closed', '#carte'],
    [false, 'available', '#distributeur'],
    [false, 'maintenance', null],
    [false, 'closed', null],
  ] as const)('HeroSection highlights the right link when open=%s and distributor=%s', (isOpen, mode, target) => {
    render(
      <HeroSection
        openStatus={{ ...computeOpenStatus(DEFAULT_CATALOG.generalInfo.schedule), isOpen }}
        distributorStatusMode={mode}
        distributorStatusText={mode}
      />
    );
    const buttons = [
      screen.getByRole('link', { name: /voir la carte/i }),
      screen.getByRole('link', { name: /distributeur 24h\/24/i }),
    ];
    for (const button of buttons) {
      expect(button).toHaveClass(button.getAttribute('href') === target ? 'bg-[#EB233C]' : 'border-white/35');
    }
  });

  it.each([
    ['maintenance', 'En maintenance'],
    ['closed', 'Hors service'],
  ] as const)('HeroSection hides distributor availability during %s', (mode, text) => {
    render(
      <HeroSection
        openStatus={computeOpenStatus(DEFAULT_CATALOG.generalInfo.schedule)}
        distributorStatusMode={mode}
        distributorStatusText={text}
      />
    );
    const distributor = screen.getByRole('status', { name: 'Distributeur' });
    expect(distributor).toHaveTextContent(text);
    expect(distributor).not.toHaveTextContent('Disponible 24h/24');
  });

  it('shows maintenance dates on demand in the hero and inline in the distributor section', async () => {
    const user = userEvent.setup();
    const message = 'Distributeur indisponible le 14 décembre.';
    render(
      <>
        <HeroSection
          openStatus={computeOpenStatus(DEFAULT_CATALOG.generalInfo.schedule)}
          distributorStatusMode="maintenance"
          distributorStatusText="En maintenance"
          maintenanceMessage={message}
        />
        <DistributorSection statusMode="maintenance" statusText="En maintenance" maintenanceMessage={message} />
      </>
    );
    const button = screen.getByRole('button', { name: /détails de la maintenance/i });
    const [popup, inline] = screen.getAllByText(message);
    expect(inline).toBeVisible();
    expect(popup).not.toBeVisible();
    await user.click(button);
    expect(popup).toBeVisible();
    await user.keyboard('{Escape}');
    expect(popup).not.toBeVisible();
    await user.click(button);
    await user.click(inline);
    expect(popup).not.toBeVisible();
  });

  it('HeroSection renders status and hours separately, welcome title, 2 CTAs, and no duplicate phone below title', () => {
    const { container } = render(
      <HeroSection
        distributorStatusMode="available"
        distributorStatusText="En service"
        openStatus={{
          isOpen: true,
          isExceptionalClosure: false,
          label: 'Ouverte ce soir jusqu’à 21h',
          detail: 'Ce soir jusqu’à 21h',
          sublabel: 'Ferme à 21h',
          currentDayIndex: 4,
        }}
      />
    );

    const section = container.querySelector('section') as HTMLElement;
    expect(section.style.minHeight).toBe('calc(100svh - var(--nav-height))');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/bienvenue à la pizz’à jo/i);
    expect(screen.getByText('Ouverte')).toBeInTheDocument();
    expect(screen.getByText('Ce soir jusqu’à 21h')).toBeInTheDocument();
    const distributor = screen.getByRole('status', { name: 'Distributeur' });
    expect(distributor).toHaveTextContent('En service');
    expect(distributor).toHaveTextContent('Disponible 24h/24');
    expect(
      screen.queryByRole('link', { name: DEFAULT_CATALOG.generalInfo.contact.phone })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /voir la carte/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /distributeur 24h\/24/i })).toBeInTheDocument();
  });

  it('MenuSection supports search, vegetarian filter, category tabs, and structured footer blocks', async () => {
    const user = userEvent.setup();
    render(<MenuSection catalog={DEFAULT_CATALOG} />);

    // Structured footer cards show Format & Suppléments, diameter, and trays
    expect(screen.getByText('Format & Suppléments')).toBeInTheDocument();
    expect(screen.getByText('Diamètre des pizzas')).toBeInTheDocument();
    expect(
      screen.getByText(`${DEFAULT_CATALOG.generalInfo.pizzaDiameterCm} cm`)
    ).toBeInTheDocument();

    // Filter vegetarian only
    const vegBtn = screen.getByRole('button', { name: /végétariennes/i });
    await user.click(vegBtn);
    expect(vegBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('Katia')).not.toBeInTheDocument();

    // Turn off vegetarian filter and search non-existent pizza -> reset button works
    await user.click(vegBtn);
    const searchInput = screen.getByPlaceholderText(/rechercher une pizza/i);
    await user.type(searchInput, 'introuvablexyz');
    expect(screen.getByText(/aucune pizza ne correspond/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /réinitialiser les filtres/i }));
    expect(screen.getByText('Lola')).toBeInTheDocument();
  });

  it('DistributorSection renders responsive srcSet and updates the current status and color', () => {
    const { rerender } = render(
      <DistributorSection statusMode="available" statusText="En service" />
    );
    const img = screen.getByAltText(/distributeur automatique/i);
    expect(img.getAttribute('srcset')).toContain('distributeur-sm.webp');
    const status = screen.getByRole('status');
    expect(status.parentElement).toContainElement(img);
    expect(status).toHaveTextContent(/^En service$/);
    expect(status.firstElementChild).toHaveClass('bg-emerald-400');

    rerender(<DistributorSection statusMode="maintenance" statusText="Maintenance temporaire" />);
    expect(status).toHaveTextContent('Maintenance temporaire');
    expect(status.firstElementChild).toHaveClass('bg-amber-400');

    rerender(
      <DistributorSection statusMode="closed" statusText="Distributeur fermé temporairement" />
    );
    expect(status).toHaveTextContent('Distributeur fermé temporairement');
    expect(status.firstElementChild).toHaveClass('bg-red-400');
  });

  it('GallerySection opens/closes lightbox and ScheduleContactSection renders contact links & holiday hours', async () => {
    const user = userEvent.setup();
    render(<GallerySection />);

    const photoBtns = screen.getAllByRole('button');
    await user.click(photoBtns[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /fermer l’aperçu/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    render(
      <ScheduleContactSection
        schedule={DEFAULT_CATALOG.generalInfo.schedule}
        contact={DEFAULT_CATALOG.generalInfo.contact}
        currentDayIndex={2}
        upcomingOpenHolidays={[
          {
            id: 'noel',
            label: 'Noël',
            dateStr: '2026-12-25',
            isToday: false,
            lunch: { open: '11:00', close: '13:00' },
            dinner: { open: '18:00', close: '21:00' },
          },
        ]}
        upcomingClosuresByDayIndex={{
          3: { dayIndex: 3, dateStr: '2026-12-16', isToday: false },
          4: { dayIndex: 4, dateStr: '2026-12-17', isToday: false },
          5: { dayIndex: 5, dateStr: '2026-12-18', isToday: false },
        }}
      />
    );

    expect(screen.getByText(/commander par téléphone/i)).toBeInTheDocument();
    expect(screen.getByText(/itinéraire gps/i)).toBeInTheDocument();
    expect(screen.getByText(/ouverture exceptionnelle \(jour férié\)/i)).toBeInTheDocument();
    expect(screen.getByText(/midi 11h - 13h • soir 18h - 21h/i)).toBeInTheDocument();

    // Base hours remain visible alongside the 3 exceptional closure notes (Mercredi, Jeudi, Vendredi)
    expect(screen.getAllByText(/fermée exceptionnellement le/i)).toHaveLength(3);
    expect(screen.getAllByText('11h - 13h').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('18h - 22h')).toHaveLength(2);
  });

  it('AnnouncementsBar lets visitors dismiss status banners in memory without persisting to storage', async () => {
    const user = userEvent.setup();
    const banners = [
      {
        id: 'b1',
        tone: 'warning' as const,
        title: 'Congés d’hiver',
        message: 'Pizzeria fermée cette semaine.',
        dismissible: true,
      },
      {
        id: 'b2',
        tone: 'info' as const,
        title: 'Info soirée',
        message: 'Match diffusé ce soir.',
        dismissible: true,
      },
    ];

    const { unmount } = render(<AnnouncementsBar banners={banners} />);
    expect(screen.getByText(/congés d’hiver/i)).toBeInTheDocument();
    expect(screen.getByText(/info soirée/i)).toBeInTheDocument();

    // Both mobile and desktop close buttons are rendered (responsive CSS classes), click one to dismiss
    const closeBtnsB1 = screen.getAllByRole('button', { name: /fermer le message congés d’hiver/i });
    expect(closeBtnsB1).toHaveLength(2);
    await user.click(closeBtnsB1[0]);
    expect(screen.queryByText(/congés d’hiver/i)).not.toBeInTheDocument();
    expect(screen.getByText(/info soirée/i)).toBeInTheDocument();

    // Dismissing the remaining banner removes the whole bar cleanly
    const closeBtnsB2 = screen.getAllByRole('button', { name: /fermer le message info soirée/i });
    await user.click(closeBtnsB2[1]);
    expect(screen.queryByText(/info soirée/i)).not.toBeInTheDocument();

    // Reloading (fresh mount) shows banners again since nothing is persisted in storage
    unmount();
    render(<AnnouncementsBar banners={banners} />);
    expect(screen.getByText(/congés d’hiver/i)).toBeInTheDocument();
  });
});
