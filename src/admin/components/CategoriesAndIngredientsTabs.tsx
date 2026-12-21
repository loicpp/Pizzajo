import { useMemo, useState, type FormEvent } from 'react';
import { GripVertical, Leaf, Plus, Trash2 } from 'lucide-react';
import {
  formatPriceCents,
  getIngredientExtraPriceCents,
  sortIngredientsByFamilyAndName,
} from '../../shared/scheduleUtils';
import { formatCategoryName, formatIngredientName } from '../../shared/textFormat';
import type {
  CatalogData,
  CategoryItem,
  IngredientCategory,
  IngredientItem,
} from '../../shared/types';

export const DIRTY_ROW_CLASS = 'bg-stone-200/70 border-l-4 border-l-stone-500';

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

function isCategoryModified(cat: CategoryItem, base: CategoryItem | undefined): boolean {
  if (!base) return true;
  return (
    cat.name !== base.name ||
    cat.description !== base.description ||
    cat.order !== base.order
  );
}

export function CategoriesTab({
  catalog,
  baseCatalog,
  onChange,
}: {
  catalog: CatalogData;
  baseCatalog: CatalogData;
  onChange: (next: CatalogData) => void;
}) {
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [armedId, setArmedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const baseCategoriesMap = useMemo(
    () => new Map(baseCatalog.categories.map((c) => [c.id, c])),
    [baseCatalog.categories]
  );

  const sorted = useMemo(
    () => [...catalog.categories].sort((a, b) => a.order - b.order),
    [catalog.categories]
  );

  const applyNewCategoryOrder = (orderedList: CategoryItem[]) => {
    const orderById = new Map(orderedList.map((cat, idx) => [cat.id, idx + 1]));
    const changed = catalog.categories.some((c) => orderById.get(c.id) !== c.order);
    if (!changed) return;
    onChange({
      ...catalog,
      categories: catalog.categories.map((c) => ({
        ...c,
        order: orderById.get(c.id) ?? c.order,
      })),
    });
  };

  const handleDropOnCategory = (targetId: string) => {
    if (!draggingId || draggingId === targetId) return;
    const fromIdx = sorted.findIndex((c) => c.id === draggingId);
    const toIdx = sorted.findIndex((c) => c.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    applyNewCategoryOrder(reorderArray(sorted, fromIdx, toIdx));
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const formattedName = formatCategoryName(newName);
    if (!formattedName) return;
    const baseId = slugify(formattedName);
    const id = catalog.categories.some((c) => c.id === baseId)
      ? `${baseId}-${Date.now().toString(36)}`
      : baseId;
    const maxOrder = sorted.reduce((m, c) => Math.max(m, c.order), 0);

    const created: CategoryItem = {
      id,
      name: formattedName,
      description: newDesc.trim(),
      order: maxOrder + 1,
    };

    onChange({ ...catalog, categories: [...catalog.categories, created] });
    setNewName('');
    setNewDesc('');
  };

  const removeCategory = (cat: CategoryItem) => {
    const attached = catalog.pizzas.filter((p) => p.categoryId === cat.id);
    if (attached.length > 0) {
      window.alert(
        `Impossible de supprimer « ${cat.name} » tant qu’elle contient ${attached.length} pizza(s). Déplacez ou supprimez d’abord ces pizzas.`
      );
      return;
    }
    if (!window.confirm(`Supprimer la catégorie « ${cat.name} » ?`)) return;
    const remaining = sorted.filter((c) => c.id !== cat.id);
    const orderById = new Map(remaining.map((c, idx) => [c.id, idx + 1]));
    onChange({
      ...catalog,
      categories: remaining.map((c) => ({ ...c, order: orderById.get(c.id) ?? c.order })),
    });
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
      >
        <div className="flex-1">
          <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
            Nouvelle catégorie *
          </label>
          <input
            type="text"
            lang="fr"
            spellCheck={true}
            required
            maxLength={80}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="ex : Les Éphémères d’Été"
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
          />
        </div>
        <div className="flex-1">
          <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
            Sous-titre descriptif (optionnel)
          </label>
          <input
            type="text"
            maxLength={140}
            lang="fr"
            spellCheck={true}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Courte description affichée sous le titre…"
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 shrink-0"
        >
          <Plus className="h-4 w-4" />
          Ajouter
        </button>
      </form>

      <p className="text-xs font-medium text-stone-500 px-1">
        💡 Maintenez la poignée à gauche d’une carte et glissez-la pour modifier l’ordre d’affichage des catégories.
      </p>

      <div className="rounded-2xl bg-white border border-stone-200 overflow-hidden divide-y divide-stone-100">
        {sorted.map((cat) => {
          const count = catalog.pizzas.filter((p) => p.categoryId === cat.id).length;
          const isBeingDragged = draggingId === cat.id;
          const isDropTarget = overId === cat.id && draggingId && draggingId !== cat.id;
          const isDirty = isCategoryModified(cat, baseCategoriesMap.get(cat.id));

          return (
            <div
              key={cat.id}
              data-cat-dnd-id={cat.id}
              draggable={armedId === cat.id}
              onDragStart={(e) => {
                setDraggingId(cat.id);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', cat.id);
              }}
              onDragOver={(e) => {
                if (!draggingId) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (overId !== cat.id) setOverId(cat.id);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDropOnCategory(cat.id);
                setDraggingId(null);
                setOverId(null);
                setArmedId(null);
              }}
              onDragEnd={() => {
                setDraggingId(null);
                setOverId(null);
                setArmedId(null);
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
                tabIndex={0}
                title="Glisser pour changer l’ordre"
                aria-label={`Déplacer la catégorie ${cat.name}`}
                onMouseDown={() => setArmedId(cat.id)}
                onMouseUp={() => setArmedId(null)}
                onTouchStart={() => {
                  setDraggingId(cat.id);
                }}
                onTouchMove={(e) => {
                  const touch = e.touches[0];
                  if (!touch) return;
                  const el = document
                    .elementFromPoint(touch.clientX, touch.clientY)
                    ?.closest('[data-cat-dnd-id]');
                  const targetId = el?.getAttribute('data-cat-dnd-id');
                  if (targetId && targetId !== overId) {
                    setOverId(targetId);
                  }
                }}
                onTouchEnd={() => {
                  if (overId) handleDropOnCategory(overId);
                  setDraggingId(null);
                  setOverId(null);
                }}
                className="cursor-grab active:cursor-grabbing touch-none rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 shrink-0"
              >
                <GripVertical className="h-5 w-5" />
              </div>

              <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
                <div className="flex-1 grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    lang="fr"
                    spellCheck={true}
                    maxLength={80}
                    value={cat.name}
                    onChange={(e) =>
                      onChange({
                        ...catalog,
                        categories: catalog.categories.map((c) =>
                          c.id === cat.id ? { ...c, name: e.target.value } : c
                        ),
                      })
                    }
                    onBlur={(e) => {
                      const formatted = formatCategoryName(e.target.value);
                      if (formatted && formatted !== cat.name) {
                        onChange({
                          ...catalog,
                          categories: catalog.categories.map((c) =>
                            c.id === cat.id ? { ...c, name: formatted } : c
                          ),
                        });
                      }
                    }}
                    className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm font-extrabold text-stone-900"
                  />
                  <input
                    type="text"
                    maxLength={140}
                    lang="fr"
                    spellCheck={true}
                    value={cat.description}
                    placeholder="Description optionnelle…"
                    onChange={(e) =>
                      onChange({
                        ...catalog,
                        categories: catalog.categories.map((c) =>
                          c.id === cat.id ? { ...c, description: e.target.value } : c
                        ),
                      })
                    }
                    className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600"
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-stone-500 mr-1">{count} pizzas</span>
                  <button
                    type="button"
                    onClick={() => removeCategory(cat)}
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
  );
}

const ING_CATEGORY_LABELS: Record<IngredientCategory, string> = {
  base: 'Base',
  fromage: 'Fromage',
  viande: 'Viande / Charcuterie',
  poisson: 'Poisson / Fruits de mer',
  legume: 'Légume / Fruit',
  sauce_autre: 'Sauce / Condiment / Autre',
};

function resolveAutoVegetarian(category: IngredientCategory, currentVeg: boolean): boolean {
  if (category === 'fromage' || category === 'legume') return true;
  if (category === 'viande' || category === 'poisson') return false;
  return currentVeg;
}

function isIngredientModified(ing: IngredientItem, base: IngredientItem | undefined): boolean {
  if (!base) return true;
  return (
    ing.name !== base.name ||
    ing.category !== base.category ||
    ing.isVegetarian !== base.isVegetarian
  );
}

export function IngredientsTab({
  catalog,
  baseCatalog,
  onChange,
}: {
  catalog: CatalogData;
  baseCatalog: CatalogData;
  onChange: (next: CatalogData) => void;
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<IngredientCategory>('fromage');
  const [isVegetarian, setIsVegetarian] = useState(true);

  const baseIngredientsMap = useMemo(
    () => new Map(baseCatalog.ingredients.map((i) => [i.id, i])),
    [baseCatalog.ingredients]
  );

  const sortedIngredients = useMemo(
    () => sortIngredientsByFamilyAndName(catalog.ingredients),
    [catalog.ingredients]
  );

  const handleAddIngredient = (e: FormEvent) => {
    e.preventDefault();
    const formattedName = formatIngredientName(name);
    if (!formattedName) return;

    const baseId = slugify(formattedName);
    const id = catalog.ingredients.some((i) => i.id === baseId)
      ? `${baseId}-${Date.now().toString(36)}`
      : baseId;

    const created: IngredientItem = {
      id,
      name: formattedName,
      category,
      isVegetarian,
    };

    onChange({ ...catalog, ingredients: [...catalog.ingredients, created] });
    setName('');
  };

  const handleRemoveIngredient = (ing: IngredientItem) => {
    const usedBy = catalog.pizzas.filter((p) => p.ingredientIds.includes(ing.id));
    if (usedBy.length > 0) {
      if (
        !window.confirm(
          `Attention : « ${ing.name} » est utilisé dans ${usedBy.length} pizza(s) (${usedBy
            .map((p) => p.name)
            .join(', ')}). Voulez-vous vraiment le retirer de ces recettes et le supprimer ?`
        )
      ) {
        return;
      }
    } else if (!window.confirm(`Supprimer l’ingrédient « ${ing.name} » ?`)) {
      return;
    }

    onChange({
      ...catalog,
      ingredients: catalog.ingredients.filter((i) => i.id !== ing.id),
      pizzas: catalog.pizzas.map((p) => ({
        ...p,
        ingredientIds: p.ingredientIds.filter((id) => id !== ing.id),
      })),
    });
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAddIngredient}
        className="rounded-2xl bg-white border border-stone-200 p-5 grid gap-3 sm:grid-cols-12 items-end"
      >
        <div className="sm:col-span-5">
          <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
            Nouvel ingrédient *
          </label>
          <input
            type="text"
            lang="fr"
            spellCheck={true}
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ex : Burrata, Roquette…"
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-bold uppercase text-stone-500 mb-1">Famille</label>
          <select
            value={category}
            onChange={(e) => {
              const nextCat = e.target.value as IngredientCategory;
              setCategory(nextCat);
              setIsVegetarian((prev) => resolveAutoVegetarian(nextCat, prev));
            }}
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
          >
            {Object.entries(ING_CATEGORY_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-1 flex items-center pb-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isVegetarian}
              onChange={(e) => setIsVegetarian(e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            Végé
          </label>
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700"
          >
            <Plus className="h-4 w-4" />
            Ajouter
          </button>
        </div>
      </form>

      {/* Liste des ingrédients triés par famille puis par ordre alphabétique */}
      <div className="rounded-2xl bg-white border border-stone-200 overflow-hidden divide-y divide-stone-100">
        {sortedIngredients.map((ing) => {
          const usedCount = catalog.pizzas.filter((p) => p.ingredientIds.includes(ing.id)).length;
          const extraCents = getIngredientExtraPriceCents(ing.category, catalog.generalInfo);
          const isDirty = isIngredientModified(ing, baseIngredientsMap.get(ing.id));

          return (
            <div
              key={ing.id}
              className={`p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                isDirty ? DIRTY_ROW_CLASS : 'bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  lang="fr"
                  spellCheck={true}
                  maxLength={80}
                  value={ing.name}
                  onChange={(e) =>
                    onChange({
                      ...catalog,
                      ingredients: catalog.ingredients.map((i) =>
                        i.id === ing.id ? { ...i, name: e.target.value } : i
                      ),
                    })
                  }
                  onBlur={(e) => {
                    const formatted = formatIngredientName(e.target.value);
                    if (formatted && formatted !== ing.name) {
                      onChange({
                        ...catalog,
                        ingredients: catalog.ingredients.map((i) =>
                          i.id === ing.id ? { ...i, name: formatted } : i
                        ),
                      });
                    }
                  }}
                  className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-sm font-bold text-stone-900 w-44"
                />

                <select
                  value={ing.category}
                  onChange={(e) => {
                    const nextCat = e.target.value as IngredientCategory;
                    onChange({
                      ...catalog,
                      ingredients: catalog.ingredients.map((i) =>
                        i.id === ing.id
                          ? {
                              ...i,
                              category: nextCat,
                              isVegetarian: resolveAutoVegetarian(nextCat, i.isVegetarian),
                            }
                          : i
                      ),
                    });
                  }}
                  className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700"
                >
                  {Object.entries(ING_CATEGORY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>

                <label className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ing.isVegetarian}
                    onChange={(e) =>
                      onChange({
                        ...catalog,
                        ingredients: catalog.ingredients.map((i) =>
                          i.id === ing.id ? { ...i, isVegetarian: e.target.checked } : i
                        ),
                      })
                    }
                    className="h-3.5 w-3.5 accent-emerald-600"
                  />
                  <Leaf className="h-3.5 w-3.5" />
                  Végé
                </label>

                <span className="text-xs text-stone-500">({usedCount} pizzas)</span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-medium text-stone-500">
                  Suppl. auto : {formatPriceCents(extraCents)}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveIngredient(ing)}
                  className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                  title="Supprimer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
