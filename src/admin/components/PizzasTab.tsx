import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Edit3, GripVertical, Percent, Plus, Search, Trash2 } from 'lucide-react';
import {
  formatPriceCents,
  parseEurosToCents,
  sortIngredientsByFamilyAndName,
} from '../../shared/scheduleUtils';
import { formatPizzaName } from '../../shared/textFormat';
import type { CatalogData, PizzaBase, PizzaItem, TrayItem } from '../../shared/types';
import { DIRTY_ROW_CLASS } from './CategoriesAndIngredientsTabs';

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `item-${Date.now()}`
  );
}

function reorderArray<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return list;
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

function isPizzaModified(pizza: PizzaItem, base: PizzaItem | undefined): boolean {
  if (!base) return true;
  return (
    pizza.name !== base.name ||
    pizza.priceCents !== base.priceCents ||
    pizza.categoryId !== base.categoryId ||
    pizza.base !== base.base ||
    pizza.badge !== base.badge ||
    pizza.customIngredientsNote !== base.customIngredientsNote ||
    pizza.order !== base.order ||
    pizza.ingredientIds.join(',') !== base.ingredientIds.join(',')
  );
}

function isTrayModified(tray: TrayItem, base: TrayItem | undefined): boolean {
  if (!base) return true;
  return tray.name !== base.name || tray.priceCents !== base.priceCents;
}

export function PizzasTab({
  catalog,
  baseCatalog,
  onChange,
}: {
  catalog: CatalogData;
  baseCatalog: CatalogData;
  onChange: (next: CatalogData) => void;
}) {
  const [filterCat, setFilterCat] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [editingPizza, setEditingPizza] = useState<PizzaItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [priceInput, setPriceInput] = useState('12,50');
  const [bulkDeltaInput, setBulkDeltaInput] = useState('0,50');
  const [bulkCategory, setBulkCategory] = useState('all');
  const [diameterDraft, setDiameterDraft] = useState(
    String(catalog.generalInfo.pizzaDiameterCm)
  );
  const diameterTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDiameterDraft(String(catalog.generalInfo.pizzaDiameterCm));
  }, [catalog.generalInfo.pizzaDiameterCm]);

  useEffect(() => {
    return () => {
      if (diameterTimerRef.current !== null) {
        window.clearTimeout(diameterTimerRef.current);
      }
    };
  }, []);

  const commitDiameter = (raw: string) => {
    if (diameterTimerRef.current !== null) {
      window.clearTimeout(diameterTimerRef.current);
      diameterTimerRef.current = null;
    }
    const trimmed = raw.trim();
    if (!trimmed) {
      setDiameterDraft(String(catalog.generalInfo.pizzaDiameterCm));
      return;
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(parsed)) {
      setDiameterDraft(String(catalog.generalInfo.pizzaDiameterCm));
      return;
    }
    const clamped = Math.min(60, Math.max(15, parsed));
    setDiameterDraft(String(clamped));
    if (clamped !== catalog.generalInfo.pizzaDiameterCm) {
      onChange({
        ...catalog,
        generalInfo: {
          ...catalog.generalInfo,
          pizzaDiameterCm: clamped,
        },
      });
    }
  };

  // États Drag & Drop par poignée à gauche
  const [armedPizzaId, setArmedPizzaId] = useState<string | null>(null);
  const [draggingPizzaId, setDraggingPizzaId] = useState<string | null>(null);
  const [overPizzaId, setOverPizzaId] = useState<string | null>(null);

  const basePizzasMap = useMemo(
    () => new Map(baseCatalog.pizzas.map((p) => [p.id, p])),
    [baseCatalog.pizzas]
  );

  const baseTraysMap = useMemo(
    () => new Map(baseCatalog.generalInfo.traysInfo.items.map((t) => [t.id, t])),
    [baseCatalog.generalInfo.traysInfo.items]
  );

  const categoriesSorted = useMemo(
    () => [...catalog.categories].sort((a, b) => a.order - b.order),
    [catalog.categories]
  );

  const sortedIngredients = useMemo(
    () => sortIngredientsByFamilyAndName(catalog.ingredients),
    [catalog.ingredients]
  );

  const ingredientsMap = useMemo(
    () => new Map(catalog.ingredients.map((i) => [i.id, i])),
    [catalog.ingredients]
  );

  const openNewPizza = () => {
    const defaultCat = filterCat !== 'all' ? filterCat : categoriesSorted[0]?.id ?? 'traditionnels';
    const maxOrder = catalog.pizzas
      .filter((p) => p.categoryId === defaultCat)
      .reduce((m, p) => Math.max(m, p.order), 0);

    setIsNew(true);
    setPriceInput('12,50');
    setEditingPizza({
      id: '',
      name: '',
      categoryId: defaultCat,
      base: 'tomate',
      ingredientIds: ['tomate', 'fromage'],
      customIngredientsNote: '',
      priceCents: 1250,
      badge: 'Nouveau',
      order: maxOrder + 1,
    });
  };

  const openEditPizza = (pizza: PizzaItem) => {
    setIsNew(false);
    setPriceInput((pizza.priceCents / 100).toFixed(2).replace('.', ','));
    setEditingPizza({ ...pizza, ingredientIds: [...pizza.ingredientIds] });
  };

  const handleSaveModal = (e: FormEvent) => {
    e.preventDefault();
    if (!editingPizza) return;
    const cents = parseEurosToCents(priceInput);
    if (cents === null || cents < 100 || cents > 15000) {
      window.alert('Veuillez saisir un prix valide compris entre 1,00 € et 150,00 € (ex : 12,50).');
      return;
    }

    const formattedName = formatPizzaName(editingPizza.name);
    if (!formattedName) {
      window.alert('Veuillez saisir un nom de pizza valide.');
      return;
    }

    let id = editingPizza.id;
    if (isNew || !id) {
      const baseSlug = slugify(formattedName);
      id = catalog.pizzas.some((p) => p.id === baseSlug)
        ? `${baseSlug}-${Date.now().toString(36)}`
        : baseSlug;
    }

    let nextOrder = editingPizza.order;
    const previous = catalog.pizzas.find((p) => p.id === id);
    if (previous && previous.categoryId !== editingPizza.categoryId) {
      nextOrder =
        catalog.pizzas
          .filter((p) => p.categoryId === editingPizza.categoryId)
          .reduce((m, p) => Math.max(m, p.order), 0) + 1;
    }

    const updated: PizzaItem = {
      ...editingPizza,
      id,
      name: formattedName,
      badge: editingPizza.badge.trim(),
      customIngredientsNote: editingPizza.customIngredientsNote.trim(),
      priceCents: cents,
      order: nextOrder,
    };

    const nextPizzas = isNew
      ? [...catalog.pizzas, updated]
      : catalog.pizzas.map((p) => (p.id === updated.id ? updated : p));

    onChange({ ...catalog, pizzas: nextPizzas });
    setEditingPizza(null);
  };

  const handleDeletePizza = (pizza: PizzaItem) => {
    if (
      !window.confirm(
        `Supprimer la pizza « ${pizza.name} » du brouillon ? (Les 3 dernières versions restent sauvegardées dans l’onglet Backups).`
      )
    ) {
      return;
    }
    onChange({
      ...catalog,
      pizzas: catalog.pizzas.filter((p) => p.id !== pizza.id),
    });
  };

  const handleInlinePriceChange = (pizzaId: string, inputEl: HTMLInputElement) => {
    const cents = parseEurosToCents(inputEl.value);
    const current = catalog.pizzas.find((p) => p.id === pizzaId);
    if (!current) return;
    if (cents === null || cents < 100 || cents > 15000) {
      inputEl.value = (current.priceCents / 100).toFixed(2).replace('.', ',');
      window.alert('Prix invalide : saisissez un montant entre 1,00 € et 150,00 €.');
      return;
    }
    if (cents === current.priceCents) return;
    onChange({
      ...catalog,
      pizzas: catalog.pizzas.map((p) => (p.id === pizzaId ? { ...p, priceCents: cents } : p)),
    });
  };

  const handleDropOnPizza = (targetId: string) => {
    if (!draggingPizzaId || draggingPizzaId === targetId) return;
    const dragged = catalog.pizzas.find((p) => p.id === draggingPizzaId);
    const target = catalog.pizzas.find((p) => p.id === targetId);
    if (!dragged || !target) return;

    if (dragged.categoryId === target.categoryId) {
      const siblings = catalog.pizzas
        .filter((p) => p.categoryId === dragged.categoryId)
        .sort((a, b) => a.order - b.order);
      const fromIdx = siblings.findIndex((p) => p.id === dragged.id);
      const toIdx = siblings.findIndex((p) => p.id === target.id);
      if (fromIdx < 0 || toIdx < 0) return;

      const reordered = reorderArray(siblings, fromIdx, toIdx);
      // Réutiliser les rangs existants, même après une suppression.
      const orderById = new Map(reordered.map((p, idx) => [p.id, siblings[idx].order]));

      onChange({
        ...catalog,
        pizzas: catalog.pizzas.map((p) =>
          orderById.has(p.id) ? { ...p, order: orderById.get(p.id)! } : p
        ),
      });
    } else {
      const newSiblings = catalog.pizzas
        .filter((p) => p.categoryId === target.categoryId)
        .sort((a, b) => a.order - b.order);
      const insertIdx = newSiblings.findIndex((p) => p.id === target.id);
      const updatedNewSiblings = [...newSiblings];
      updatedNewSiblings.splice(Math.max(0, insertIdx), 0, {
        ...dragged,
        categoryId: target.categoryId,
      });

      const lastOrder = newSiblings[newSiblings.length - 1].order;
      const newOrderMap = new Map(updatedNewSiblings.map((p, idx) => [
        p.id, newSiblings[idx]?.order ?? lastOrder + 1,
      ]));

      onChange({
        ...catalog,
        pizzas: catalog.pizzas.map((p) => {
          if (p.id === dragged.id) {
            return {
              ...p,
              categoryId: target.categoryId,
              order: newOrderMap.get(p.id) ?? 1,
            };
          }
          if (newOrderMap.has(p.id)) {
            return { ...p, order: newOrderMap.get(p.id)! };
          }
          return p;
        }),
      });
    }
  };

  const applyBulkPriceAdjustment = (sign: 1 | -1) => {
    const deltaCents = parseEurosToCents(bulkDeltaInput);
    if (!deltaCents) {
      window.alert('Montant invalide (ex: 0,50).');
      return;
    }
    const signedDelta = sign * deltaCents;
    const scopeLabel =
      bulkCategory === 'all'
        ? 'toutes les pizzas'
        : `la catégorie « ${catalog.categories.find((c) => c.id === bulkCategory)?.name ?? ''} »`;

    if (
      !window.confirm(
        `Appliquer ${sign > 0 ? '+' : '-'}${formatPriceCents(deltaCents)} sur ${scopeLabel} dans le brouillon ?`
      )
    ) {
      return;
    }

    onChange({
      ...catalog,
      pizzas: catalog.pizzas.map((p) => {
        if (bulkCategory !== 'all' && p.categoryId !== bulkCategory) return p;
        return {
          ...p,
          priceCents: Math.max(100, p.priceCents + signedDelta),
        };
      }),
    });
  };

  const toggleIngredientOnDraftPizza = (ingId: string) => {
    if (!editingPizza) return;
    const exists = editingPizza.ingredientIds.includes(ingId);
    const nextIds = exists
      ? editingPizza.ingredientIds.filter((i) => i !== ingId)
      : [...editingPizza.ingredientIds, ingId];
    setEditingPizza({ ...editingPizza, ingredientIds: nextIds });
  };

  const isSearchActive = search.trim().length > 0;

  const filteredPizzas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.pizzas
      .filter((p) => (filterCat === 'all' ? true : p.categoryId === filterCat))
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .sort((a, b) => {
        const catA = catalog.categories.find((c) => c.id === a.categoryId)?.order ?? 99;
        const catB = catalog.categories.find((c) => c.id === b.categoryId)?.order ?? 99;
        return catA - catB || a.order - b.order;
      });
  }, [catalog.pizzas, catalog.categories, filterCat, search]);

  const isSupplementsModified =
    catalog.generalInfo.meatCheeseExtraCents !== baseCatalog.generalInfo.meatCheeseExtraCents ||
    catalog.generalInfo.otherExtraCents !== baseCatalog.generalInfo.otherExtraCents ||
    catalog.generalInfo.pizzaDiameterCm !== baseCatalog.generalInfo.pizzaDiameterCm;

  const { traysInfo } = catalog.generalInfo;

  return (
    <div className="space-y-5">
      {/* Barre supérieure : ajout + ajustement groupé des prix */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-stone-200 p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
            <input
              type="search"
              lang="fr"
              spellCheck={true}
              maxLength={80}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer par nom de pizza…"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-medium"
          >
            <option value="all">Toutes catégories ({catalog.pizzas.length})</option>
            {categoriesSorted.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={openNewPizza}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 shrink-0"
          >
            <Plus className="h-4 w-4" />
            Ajouter une pizza
          </button>
        </div>

        {/* Ajustement rapide des prix en lot */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase text-stone-500 flex items-center gap-1">
            <Percent className="h-3.5 w-3.5 text-red-600" />
            Ajuster les prix en lot :
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={bulkCategory}
              onChange={(e) => setBulkCategory(e.target.value)}
              className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1.5 text-xs font-medium"
            >
              <option value="all">Toute la carte</option>
              {categoriesSorted.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              lang="fr"
              spellCheck={true}
              maxLength={10}
              value={bulkDeltaInput}
              onChange={(e) => setBulkDeltaInput(e.target.value)}
              className="w-16 rounded-lg border border-stone-300 px-2 py-1.5 text-xs text-center font-bold"
              aria-label="Montant en euros"
            />
            <button
              type="button"
              onClick={() => applyBulkPriceAdjustment(1)}
              className="rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-stone-800"
            >
              + €
            </button>
            <button
              type="button"
              onClick={() => applyBulkPriceAdjustment(-1)}
              className="rounded-lg bg-stone-200 px-2.5 py-1.5 text-xs font-bold text-stone-800 hover:bg-stone-300"
            >
              - €
            </button>
          </div>
        </div>
      </div>

      <p className="text-xs font-medium text-stone-500 px-1">
        {isSearchActive
          ? 'ℹ️ Effacez la recherche pour réordonner les pizzas par glisser-déposer.'
          : '💡 Maintenez la poignée à gauche d’une pizza et glissez-la pour modifier son ordre d’affichage.'}
      </p>

      {/* Liste des pizzas avec Drag & Drop et surbrillance de toute la ligne si modifiée */}
      <div className="rounded-2xl bg-white border border-stone-200 overflow-hidden shadow-2xs">
        <div className="divide-y divide-stone-100">
          {filteredPizzas.map((pizza) => {
            const catName = catalog.categories.find((c) => c.id === pizza.categoryId)?.name ?? '';
            const ingNames = pizza.ingredientIds
              .map((id) => ingredientsMap.get(id)?.name)
              .filter(Boolean)
              .join(', ');
            const isBeingDragged = draggingPizzaId === pizza.id;
            const isDropTarget =
              overPizzaId === pizza.id && draggingPizzaId && draggingPizzaId !== pizza.id;
            const isDirty = isPizzaModified(pizza, basePizzasMap.get(pizza.id));

            return (
              <div
                key={pizza.id}
                data-pizza-dnd-id={pizza.id}
                draggable={!isSearchActive && armedPizzaId === pizza.id}
                onDragStart={(e) => {
                  if (isSearchActive) return;
                  setDraggingPizzaId(pizza.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', pizza.id);
                }}
                onDragOver={(e) => {
                  if (!draggingPizzaId || isSearchActive) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (overPizzaId !== pizza.id) setOverPizzaId(pizza.id);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnPizza(pizza.id);
                  setDraggingPizzaId(null);
                  setOverPizzaId(null);
                  setArmedPizzaId(null);
                }}
                onDragEnd={() => {
                  setDraggingPizzaId(null);
                  setOverPizzaId(null);
                  setArmedPizzaId(null);
                }}
                className={`p-3.5 sm:p-4 flex items-center gap-3 transition ${
                  isDirty ? DIRTY_ROW_CLASS : 'bg-white'
                } ${isBeingDragged ? 'opacity-40 bg-stone-100' : ''} ${
                  isDropTarget ? 'ring-2 ring-inset ring-red-500 bg-red-50/40' : ''
                }`}
              >
                {/* Poignée Drag & Drop à gauche */}
                <div
                  role="button"
                  tabIndex={isSearchActive ? -1 : 0}
                  title={
                    isSearchActive
                      ? 'Effacez la recherche pour déplacer'
                      : 'Glisser pour changer l’ordre'
                  }
                  aria-label={`Déplacer la pizza ${pizza.name}`}
                  onMouseDown={() => {
                    if (!isSearchActive) setArmedPizzaId(pizza.id);
                  }}
                  onMouseUp={() => setArmedPizzaId(null)}
                  onTouchStart={() => {
                    if (!isSearchActive) setDraggingPizzaId(pizza.id);
                  }}
                  onTouchMove={(e) => {
                    if (isSearchActive) return;
                    const touch = e.touches[0];
                    if (!touch) return;
                    const el = document
                      .elementFromPoint(touch.clientX, touch.clientY)
                      ?.closest('[data-pizza-dnd-id]');
                    const targetId = el?.getAttribute('data-pizza-dnd-id');
                    if (targetId && targetId !== overPizzaId) {
                      setOverPizzaId(targetId);
                    }
                  }}
                  onTouchEnd={() => {
                    if (overPizzaId) handleDropOnPizza(overPizzaId);
                    setDraggingPizzaId(null);
                    setOverPizzaId(null);
                  }}
                  className={`touch-none rounded-lg p-1.5 shrink-0 ${
                    isSearchActive
                      ? 'text-stone-200 cursor-not-allowed'
                      : 'cursor-grab active:cursor-grabbing text-stone-400 hover:bg-stone-100 hover:text-stone-700'
                  }`}
                >
                  <GripVertical className="h-5 w-5" />
                </div>

                <div className="flex-1 flex flex-col md:flex-row md:items-center justify-between gap-3 min-w-0">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-stone-900">{pizza.name}</span>
                      <span className="rounded-full bg-white/80 border border-stone-200/80 px-2.5 py-0.5 text-xs font-semibold text-stone-600">
                        {catName}
                      </span>
                      {pizza.badge && (
                        <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700">
                          {pizza.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-600 mt-1 truncate">
                      {ingNames} {pizza.customIngredientsNote}
                    </p>
                  </div>

                  {/* Édition rapide du prix + Modifier / Supprimer */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="flex items-center gap-1 bg-white border border-stone-200 rounded-xl px-2.5 py-1">
                      <input
                        key={`${pizza.id}-${pizza.priceCents}`}
                        type="text"
                        lang="fr"
                        spellCheck={true}
                        maxLength={10}
                        defaultValue={(pizza.priceCents / 100).toFixed(2).replace('.', ',')}
                        onBlur={(e) => handleInlinePriceChange(pizza.id, e.currentTarget)}
                        className="w-14 bg-transparent text-right text-sm font-black text-stone-900 focus:outline-none"
                        title="Modifier rapidement le prix"
                      />
                      <span className="text-xs font-bold text-stone-500">€</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditPizza(pizza)}
                      className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-2 text-xs font-bold text-white hover:bg-stone-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Modifier
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeletePizza(pizza)}
                      className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100"
                      title="Supprimer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bas d'onglet (hors recherche) : Suppléments & Plaques apéritives 60 toasts */}
      <div className="grid gap-5 lg:grid-cols-2 min-w-0">
        {/* 1. Prix des Suppléments & Format des Pizzas */}
        <div
          className={`min-w-0 rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-2xs space-y-3 transition ${
            isSupplementsModified ? DIRTY_ROW_CLASS : 'bg-white'
          }`}
        >
          <div>
            <h3 className="text-base font-extrabold text-stone-900">
              Prix des Suppléments & Format des Pizzas
            </h3>
            <p className="text-xs text-stone-500">
              Le coût d’un supplément se déduit de sa famille (Viande, Fromage, Poisson & Fruits de mer vs Autres).
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
            <div className="flex flex-col justify-end">
              <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
                Viande / Fromage (€)
              </label>
              <input
                key={`meat-${catalog.generalInfo.meatCheeseExtraCents}`}
                type="text"
                lang="fr"
                spellCheck={true}
                maxLength={10}
                defaultValue={(catalog.generalInfo.meatCheeseExtraCents / 100)
                  .toFixed(2)
                  .replace('.', ',')}
                onBlur={(e) => {
                  const c = parseEurosToCents(e.target.value);
                  if (c !== null && c <= 5000) {
                    onChange({
                      ...catalog,
                      generalInfo: { ...catalog.generalInfo, meatCheeseExtraCents: c },
                    });
                  } else {
                    e.currentTarget.value = (catalog.generalInfo.meatCheeseExtraCents / 100)
                      .toFixed(2)
                      .replace('.', ',');
                  }
                }}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
                Autres suppléments (€)
              </label>
              <input
                key={`other-${catalog.generalInfo.otherExtraCents}`}
                type="text"
                lang="fr"
                spellCheck={true}
                maxLength={10}
                defaultValue={(catalog.generalInfo.otherExtraCents / 100)
                  .toFixed(2)
                  .replace('.', ',')}
                onBlur={(e) => {
                  const c = parseEurosToCents(e.target.value);
                  if (c !== null && c <= 5000) {
                    onChange({
                      ...catalog,
                      generalInfo: { ...catalog.generalInfo, otherExtraCents: c },
                    });
                  } else {
                    e.currentTarget.value = (catalog.generalInfo.otherExtraCents / 100)
                      .toFixed(2)
                      .replace('.', ',');
                  }
                }}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label
                htmlFor="pizza-diameter-cm"
                className="block text-xs font-bold uppercase text-stone-500 mb-1"
              >
                Diamètre (cm)
              </label>
              <input
                id="pizza-diameter-cm"
                type="text"
                lang="fr"
                spellCheck={true}
                inputMode="numeric"
                maxLength={3}
                value={diameterDraft}
                onChange={(e) => {
                  const next = e.target.value.replace(/[^\d]/g, '');
                  setDiameterDraft(next);
                  if (diameterTimerRef.current !== null) {
                    window.clearTimeout(diameterTimerRef.current);
                  }
                  diameterTimerRef.current = window.setTimeout(() => {
                    commitDiameter(next);
                  }, 2000);
                }}
                onBlur={(e) => commitDiameter(e.currentTarget.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold"
              />
            </div>
          </div>
        </div>

        {/* 2. Plaques apéritives (60 toasts) */}
        <div className="min-w-0 rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-start sm:items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-extrabold text-stone-900">
                Plaques apéritives (60 toasts)
              </h3>
              <p className="text-xs text-stone-500">
                La mention de commande 48h à l’avance est affichée en statique sur le site.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...catalog,
                  generalInfo: {
                    ...catalog.generalInfo,
                    traysInfo: {
                      items: [
                        ...traysInfo.items,
                        {
                          id: `plaque-${Date.now().toString(36)}`,
                          name: 'Nouvelle plaque',
                          priceCents: 2500,
                        },
                      ],
                    },
                  },
                })
              }
              className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-stone-800 shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Ajouter
            </button>
          </div>

          <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 overflow-hidden">
            {traysInfo.items.map((tray) => {
              const trayDirty = isTrayModified(tray, baseTraysMap.get(tray.id));
              return (
                <div
                  key={tray.id}
                  className={`flex items-center gap-1.5 sm:gap-2 p-2 sm:p-2.5 min-w-0 transition ${
                    trayDirty ? DIRTY_ROW_CLASS : 'bg-white'
                  }`}
                >
                  <input
                    type="text"
                    lang="fr"
                    spellCheck={true}
                    maxLength={80}
                    value={tray.name}
                    onChange={(e) =>
                      onChange({
                        ...catalog,
                        generalInfo: {
                          ...catalog.generalInfo,
                          traysInfo: {
                            items: traysInfo.items.map((t) =>
                              t.id === tray.id ? { ...t, name: e.target.value } : t
                            ),
                          },
                        },
                      })
                    }
                    className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-2.5 sm:px-3 py-1.5 text-sm"
                  />
                  <input
                    key={`${tray.id}-${tray.priceCents}`}
                    type="text"
                    lang="fr"
                    spellCheck={true}
                    maxLength={10}
                    defaultValue={(tray.priceCents / 100).toFixed(2).replace('.', ',')}
                    onBlur={(e) => {
                      const c = parseEurosToCents(e.currentTarget.value);
                      if (c !== null && c >= 100 && c <= 50000) {
                        onChange({
                          ...catalog,
                          generalInfo: {
                            ...catalog.generalInfo,
                            traysInfo: {
                              items: traysInfo.items.map((t) =>
                                t.id === tray.id ? { ...t, priceCents: c } : t
                              ),
                            },
                          },
                        });
                      } else {
                        e.currentTarget.value = (tray.priceCents / 100).toFixed(2).replace('.', ',');
                        window.alert(
                          'Prix de plaque invalide : saisissez un montant entre 1,00 € et 500,00 €.'
                        );
                      }
                    }}
                    className="w-16 sm:w-20 shrink-0 rounded-xl border border-stone-300 bg-white px-2 sm:px-2.5 py-1.5 text-sm font-bold text-right"
                  />
                  <span className="shrink-0 text-xs font-bold text-stone-500">€</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...catalog,
                        generalInfo: {
                          ...catalog.generalInfo,
                          traysInfo: {
                            items: traysInfo.items.filter((t) => t.id !== tray.id),
                          },
                        },
                      })
                    }
                    className="shrink-0 rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                    title="Supprimer cette plaque"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Modale épurée d'édition d'une pizza (sans option Disponible à la commande) */}
      {editingPizza && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveModal}
            className="my-8 w-full max-w-2xl rounded-3xl bg-white p-6 sm:p-7 shadow-2xl border border-stone-200 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-xl font-black text-stone-900">
                {isNew ? 'Nouvelle Pizza' : `Modifier « ${editingPizza.name} »`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingPizza(null)}
                className="text-sm font-bold text-stone-500 hover:text-stone-800"
              >
                Fermer
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
                  Nom de la pizza *
                </label>
                <input
                  type="text"
                  lang="fr"
                  spellCheck={true}
                  required
                  maxLength={80}
                  value={editingPizza.name}
                  onChange={(e) => setEditingPizza({ ...editingPizza, name: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
                  Prix (€) *
                </label>
                <input
                  type="text"
                  lang="fr"
                  spellCheck={true}
                  required
                  maxLength={10}
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-black"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
                  Catégorie *
                </label>
                <select
                  value={editingPizza.categoryId}
                  onChange={(e) => setEditingPizza({ ...editingPizza, categoryId: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                >
                  {categoriesSorted.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-stone-500 mb-1">Base</label>
                <select
                  value={editingPizza.base}
                  onChange={(e) =>
                    setEditingPizza({ ...editingPizza, base: e.target.value as PizzaBase })
                  }
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="tomate">Base Tomate</option>
                  <option value="creme">Base Crème</option>
                  <option value="au_choix">Base au choix (Tomate ou Crème)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
                  Badge (optionnel)
                </label>
                <input
                  type="text"
                  lang="fr"
                  spellCheck={true}
                  maxLength={35}
                  value={editingPizza.badge}
                  onChange={(e) => setEditingPizza({ ...editingPizza, badge: e.target.value })}
                  placeholder="ex : Nouveau, Spécialité…"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Sélection des ingrédients (triés par famille puis alphabétiquement) */}
            <div>
              <label className="block text-xs font-bold uppercase text-stone-500 mb-2">
                Ingrédients de la recette ({editingPizza.ingredientIds.length} sélectionnés)
              </label>
              <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
                {sortedIngredients.map((ing) => {
                  const active = editingPizza.ingredientIds.includes(ing.id);
                  return (
                    <button
                      key={ing.id}
                      type="button"
                      onClick={() => toggleIngredientOnDraftPizza(ing.id)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        active
                          ? 'bg-red-600 text-white shadow-2xs'
                          : 'bg-white border border-stone-200 text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      {ing.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
                Précision libre sur la recette (optionnel)
              </label>
              <input
                type="text"
                maxLength={140}
                lang="fr"
                spellCheck={true}
                value={editingPizza.customIngredientsNote}
                onChange={(e) =>
                  setEditingPizza({ ...editingPizza, customIngredientsNote: e.target.value })
                }
                placeholder="ex : + 3 ingrédients au choix, Base tomate ou crème…"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingPizza(null)}
                className="rounded-xl bg-stone-100 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-200"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700"
              >
                Valider dans le brouillon
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
