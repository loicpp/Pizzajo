import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATALOG } from '../../shared/defaultCatalog';
import { cloneCatalog } from '../../shared/scheduleUtils';
import type { CatalogData } from '../../shared/types';
import { CategoriesTab, IngredientsTab } from '../components/CategoriesAndIngredientsTabs';

function CategoriesHarness({ onSpy }: { onSpy?: (c: CatalogData) => void }) {
  const [catalog, setCatalog] = useState(() => cloneCatalog(DEFAULT_CATALOG));
  return (
    <CategoriesTab
      catalog={catalog}
      baseCatalog={cloneCatalog(DEFAULT_CATALOG)}
      onChange={(next) => {
        setCatalog(next);
        onSpy?.(next);
      }}
    />
  );
}

function IngredientsHarness({ onSpy }: { onSpy?: (c: CatalogData) => void }) {
  const [catalog, setCatalog] = useState(() => cloneCatalog(DEFAULT_CATALOG));
  return (
    <IngredientsTab
      catalog={catalog}
      baseCatalog={cloneCatalog(DEFAULT_CATALOG)}
      onChange={(next) => {
        setCatalog(next);
        onSpy?.(next);
      }}
    />
  );
}

describe('CategoriesTab', () => {
  it('adds a new category with formatted name and allows deleting an empty category', async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const onSpy = vi.fn();

    render(<CategoriesHarness onSpy={onSpy} />);

    // Attempt to delete a non-empty category -> blocked with alert
    const deleteButtons = screen.getAllByTitle('Supprimer');
    await user.click(deleteButtons[0]);
    expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/impossible de supprimer/i));

    // Add a new empty category
    await user.type(screen.getByPlaceholderText(/les éphémères/i), 'les spéciales de saison');
    await user.type(screen.getByPlaceholderText(/courte description/i), 'Dispo tout l’été');
    await user.click(screen.getByRole('button', { name: /ajouter/i }));

    expect(onSpy).toHaveBeenCalledTimes(1);
    const afterAdd = onSpy.mock.calls[0][0] as CatalogData;
    const created = afterAdd.categories[afterAdd.categories.length - 1];
    expect(created.name).toBe('Les Spéciales de Saison');

    // Now delete that newly added empty category
    const updatedDeleteButtons = screen.getAllByTitle('Supprimer');
    await user.click(updatedDeleteButtons[updatedDeleteButtons.length - 1]);
    expect(confirmSpy).toHaveBeenCalled();
    expect(onSpy).toHaveBeenCalledTimes(2);
    expect((onSpy.mock.calls[1][0] as CatalogData).categories).toHaveLength(
      DEFAULT_CATALOG.categories.length
    );

    // Check maxLength on category inputs
    expect(screen.getByPlaceholderText(/les éphémères/i)).toHaveAttribute('maxLength', '80');
    expect(screen.getByPlaceholderText(/courte description/i)).toHaveAttribute('maxLength', '140');
  });
});

describe('IngredientsTab', () => {
  it('auto-toggles vegetarian flag on family change and adds formatted ingredient', async () => {
    const user = userEvent.setup();
    const onSpy = vi.fn();
    render(<IngredientsHarness onSpy={onSpy} />);

    const form = screen.getByPlaceholderText(/burrata/i).closest('form')!;
    const familySelect = form.querySelector('select')!;
    const vegCheckbox = form.querySelector('input[type="checkbox"]') as HTMLInputElement;

    // Default family is 'fromage' -> vegetarian true
    expect(vegCheckbox.checked).toBe(true);

    // Switch to 'viande' -> auto vegetarian false
    await user.selectOptions(familySelect, 'viande');
    expect(vegCheckbox.checked).toBe(false);

    // Switch to 'legume' -> auto vegetarian true
    await user.selectOptions(familySelect, 'legume');
    expect(vegCheckbox.checked).toBe(true);

    await user.type(screen.getByPlaceholderText(/burrata/i), '  roquette   fraîche ');
    await user.click(screen.getByRole('button', { name: /ajouter/i }));

    expect(onSpy).toHaveBeenCalledTimes(1);
    const added = (onSpy.mock.calls[0][0] as CatalogData).ingredients.find(
      (i) => i.name === 'Roquette fraîche'
    );
    expect(added).toBeDefined();
    expect(added?.isVegetarian).toBe(true);
  });

  it('warns and removes ingredient from all pizzas when deleted', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const onSpy = vi.fn();
    render(<IngredientsHarness onSpy={onSpy} />);

    // Click delete on first ingredient (used in pizzas)
    const deleteButtons = screen.getAllByTitle(/supprimer/i);
    await user.click(deleteButtons[0]);

    expect(confirmSpy).toHaveBeenCalledWith(expect.stringMatching(/utilisé dans \d+ pizza/i));
    const afterDelete = onSpy.mock.calls[0][0] as CatalogData;
    expect(afterDelete.ingredients).toHaveLength(DEFAULT_CATALOG.ingredients.length - 1);
  });
});
