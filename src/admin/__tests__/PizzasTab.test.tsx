import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATALOG } from '../../shared/defaultCatalog';
import { cloneCatalog } from '../../shared/scheduleUtils';
import type { CatalogData } from '../../shared/types';
import { PizzasTab } from '../components/PizzasTab';

function PizzasTabHarness({
  initial = cloneCatalog(DEFAULT_CATALOG),
  onSpyChange,
}: {
  initial?: CatalogData;
  onSpyChange?: (c: CatalogData) => void;
}) {
  const [catalog, setCatalog] = useState<CatalogData>(initial);
  const baseCatalog = cloneCatalog(DEFAULT_CATALOG);
  return (
    <PizzasTab
      catalog={catalog}
      baseCatalog={baseCatalog}
      onChange={(next) => {
        setCatalog(next);
        onSpyChange?.(next);
      }}
    />
  );
}

describe('PizzasTab', () => {
  it('filters pizzas by search query (name or ingredient) and category', async () => {
    const user = userEvent.setup();
    render(<PizzasTabHarness />);

    const firstPizza = DEFAULT_CATALOG.pizzas[0];
    const secondPizza = DEFAULT_CATALOG.pizzas[1];
    const searchInput = screen.getByPlaceholderText(/filtrer par nom de pizza/i);
    await user.type(searchInput, firstPizza.name.toLowerCase());
    expect(screen.getByText(firstPizza.name)).toBeInTheDocument();
    if (!secondPizza.name.toLowerCase().includes(firstPizza.name.toLowerCase())) {
      expect(screen.queryByText(secondPizza.name)).not.toBeInTheDocument();
    }

    await user.clear(searchInput);
    const catSelect = screen.getAllByRole('combobox').find((el) =>
      within(el).queryByRole('option', { name: /toutes catégories/i })
    )!;
    await user.selectOptions(catSelect, DEFAULT_CATALOG.categories[1].id);
    const cat2Pizzas = DEFAULT_CATALOG.pizzas.filter(
      (p) => p.categoryId === DEFAULT_CATALOG.categories[1].id
    );
    expect(screen.getByText(cat2Pizzas[0].name)).toBeInTheDocument();
  });

  it('creates a new pizza via modal with auto-formatted name, and blocks invalid price/name', async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const onSpy = vi.fn();
    render(<PizzasTabHarness onSpyChange={onSpy} />);

    await user.click(screen.getByRole('button', { name: /ajouter une pizza/i }));

    // Try invalid price (< 1.00 €)
    const modal = screen.getByRole('heading', { name: /nouvelle pizza/i }).closest('form')!;
    const priceInput = within(modal).getByDisplayValue('12,50');
    const nameInput = modal.querySelector('input[type="text"]') as HTMLInputElement;
    await user.clear(priceInput);
    await user.type(priceInput, '0,50');
    await user.type(nameInput, 'test pizza');
    await user.click(within(modal).getByRole('button', { name: /valider dans le brouillon/i }));
    expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/prix valide/i));
    expect(onSpy).not.toHaveBeenCalled();

    // Try invalid price (> 150.00 €)
    await user.clear(priceInput);
    await user.type(priceInput, '150,01');
    await user.click(within(modal).getByRole('button', { name: /valider dans le brouillon/i }));
    expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/entre 1,00 € et 150,00 €/i));

    // Try whitespace-only name
    await user.clear(priceInput);
    await user.type(priceInput, '14,50');
    await user.clear(nameInput);
    await user.type(nameInput, '   ');
    await user.click(within(modal).getByRole('button', { name: /valider dans le brouillon/i }));
    expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/nom de pizza valide/i));

    // Valid creation
    await user.clear(nameInput);
    await user.type(nameInput, "l'estivale d'été");
    await user.click(within(modal).getByRole('button', { name: /valider dans le brouillon/i }));

    expect(onSpy).toHaveBeenCalledTimes(1);
    const updated = onSpy.mock.calls[0][0] as CatalogData;
    const created = updated.pizzas.find((p) => p.name === 'L’Estivale d’Été');
    expect(created).toBeDefined();
    expect(created?.priceCents).toBe(1450);
  });

  it('edits an existing pizza and handles deletion confirmation & cancellation', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm');
    const onSpy = vi.fn();
    render(<PizzasTabHarness onSpyChange={onSpy} />);

    // Edit first pizza
    const editButtons = screen.getAllByRole('button', { name: /^modifier$/i });
    await user.click(editButtons[0]);
    const modal = screen.getByRole('heading', { name: /modifier «/i }).closest('form')!;
    const badgeInput = within(modal).getByPlaceholderText(/nouveau, spécialité/i);
    await user.clear(badgeInput);
    await user.type(badgeInput, 'Coup de cœur');
    await user.click(within(modal).getByRole('button', { name: /valider dans le brouillon/i }));

    expect(onSpy).toHaveBeenCalledTimes(1);
    expect((onSpy.mock.calls[0][0] as CatalogData).pizzas[0].badge).toBe('Coup de cœur');

    // Delete: cancel first
    confirmSpy.mockReturnValueOnce(false);
    const deleteButtons = screen.getAllByTitle('Supprimer');
    await user.click(deleteButtons[0]);
    expect(onSpy).toHaveBeenCalledTimes(1);

    // Delete: confirm
    confirmSpy.mockReturnValueOnce(true);
    await user.click(deleteButtons[0]);
    expect(onSpy).toHaveBeenCalledTimes(2);
    expect((onSpy.mock.calls[1][0] as CatalogData).pizzas).toHaveLength(
      DEFAULT_CATALOG.pizzas.length - 1
    );
  });

  it('handles inline price edits (valid updates state, invalid resets input and alerts)', () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const onSpy = vi.fn();
    render(<PizzasTabHarness onSpyChange={onSpy} />);

    const getFirstInlineInput = () =>
      screen.getAllByTitle('Modifier rapidement le prix')[0] as HTMLInputElement;

    fireEvent.blur(getFirstInlineInput(), { target: { value: '15,00' } });
    expect(onSpy).toHaveBeenCalledTimes(1);
    expect((onSpy.mock.calls[0][0] as CatalogData).pizzas[0].priceCents).toBe(1500);

    // Invalid price < 1€ resets input value and alerts
    const remountedInput = getFirstInlineInput();
    remountedInput.value = '0,20';
    fireEvent.blur(remountedInput);
    expect(onSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/prix invalide/i));
    expect(remountedInput.value).toBe('15,00');

    // Invalid price > 150€ resets input value and alerts
    remountedInput.value = '200,00';
    fireEvent.blur(remountedInput);
    expect(onSpy).toHaveBeenCalledTimes(1);
    expect(remountedInput.value).toBe('15,00');
  });

  it('applies bulk price increase/decrease with floor at 1,00 € and validates delta', async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const onSpy = vi.fn();

    const cheapCatalog = cloneCatalog(DEFAULT_CATALOG);
    cheapCatalog.pizzas[0].priceCents = 120; // 1,20 €
    render(<PizzasTabHarness initial={cheapCatalog} onSpyChange={onSpy} />);

    // Invalid bulk delta -> alert
    const deltaInput = screen.getByDisplayValue('0,50');
    await user.clear(deltaInput);
    await user.type(deltaInput, '0');
    await user.click(screen.getByRole('button', { name: '+ €' }));
    expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/montant invalide/i));

    // Valid bulk decrease of 0,50 € -> pizza at 1,20 € floors at 1,00 € (100 cents)
    await user.clear(deltaInput);
    await user.type(deltaInput, '0,50');
    await user.click(screen.getByRole('button', { name: '- €' }));
    expect(confirmSpy).toHaveBeenCalled();
    const updated = onSpy.mock.calls[0][0] as CatalogData;
    expect(updated.pizzas[0].priceCents).toBe(100);
  });

  it('allows clearing pizza diameter and commits/clamps after 2s debounce or immediately on blur', () => {
    vi.useFakeTimers();
    try {
      const onSpy = vi.fn();
      render(<PizzasTabHarness onSpyChange={onSpy} />);

      const diameterInput = screen.getByLabelText(/diamètre \(cm\)/i) as HTMLInputElement;
      expect(diameterInput.value).toBe('33');
      expect(diameterInput).toHaveAttribute('maxLength', '3');

      // Clearing does not immediately reset to 33
      fireEvent.change(diameterInput, { target: { value: '' } });
      expect(diameterInput.value).toBe('');
      expect(onSpy).not.toHaveBeenCalled();

      // Typing "35" commits after 2000ms
      fireEvent.change(diameterInput, { target: { value: '35' } });
      expect(onSpy).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(onSpy).toHaveBeenCalledTimes(1);
      expect((onSpy.mock.calls[0][0] as CatalogData).generalInfo.pizzaDiameterCm).toBe(35);

      // Typing out-of-bounds "90" and blurring immediately clamps to 60
      fireEvent.change(diameterInput, { target: { value: '90' } });
      fireEvent.blur(diameterInput);
      expect(onSpy).toHaveBeenCalledTimes(2);
      expect((onSpy.mock.calls[1][0] as CatalogData).generalInfo.pizzaDiameterCm).toBe(60);
      expect(diameterInput.value).toBe('60');

      // Clearing and blurring restores previous valid diameter (60)
      fireEvent.change(diameterInput, { target: { value: '' } });
      fireEvent.blur(diameterInput);
      expect(onSpy).toHaveBeenCalledTimes(2);
      expect(diameterInput.value).toBe('60');
    } finally {
      vi.useRealTimers();
    }
  });

  it('enforces maxLength limits on text inputs and resets invalid tray price on blur', () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const onSpy = vi.fn();
    render(<PizzasTabHarness onSpyChange={onSpy} />);
    expect(screen.getByPlaceholderText(/filtrer par nom de pizza/i)).toHaveAttribute(
      'maxLength',
      '80'
    );
    expect(screen.getByLabelText(/montant en euros/i)).toHaveAttribute('maxLength', '10');

    const firstTray = DEFAULT_CATALOG.generalInfo.traysInfo.items[0];
    const expectedFormatted = (firstTray.priceCents / 100).toFixed(2).replace('.', ',');
    const trayPriceInput = screen.getByDisplayValue(expectedFormatted) as HTMLInputElement;

    // Clearing tray price resets to previous value and alerts
    trayPriceInput.value = '';
    fireEvent.blur(trayPriceInput);
    expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/prix de plaque invalide/i));
    expect(trayPriceInput.value).toBe(expectedFormatted);
    expect(onSpy).not.toHaveBeenCalled();

    // Valid tray price updates catalog
    fireEvent.blur(trayPriceInput, { target: { value: '28,50' } });
    expect(onSpy).toHaveBeenCalledTimes(1);
    expect((onSpy.mock.calls[0][0] as CatalogData).generalInfo.traysInfo.items[0].priceCents).toBe(
      2850
    );
  });
});
