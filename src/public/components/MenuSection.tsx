import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Leaf,
  PartyPopper,
  PlusCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  formatPriceCents,
  getIngredientExtraPriceCents,
  resolvePizzaIngredients,
  sortIngredientsByFamilyAndName,
} from '../../shared/scheduleUtils';
import { STATIC_TRAYS_CONTENT } from '../../shared/staticContent';
import type { CatalogData, PizzaBase } from '../../shared/types';

type QuickFilter = 'all' | 'tomate' | 'creme' | 'vegetarian';

const BASE_LABELS: Record<PizzaBase, string> = {
  tomate: 'Base Tomate',
  creme: 'Base Crème',
  au_choix: 'Tomate ou Crème',
};

export function MenuSection({ catalog }: { catalog: CatalogData }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showIngredientsDrawer, setShowIngredientsDrawer] = useState(false);

  const ingredientsMap = useMemo(
    () => new Map(catalog.ingredients.map((i) => [i.id, i])),
    [catalog.ingredients]
  );

  const sortedSupplementIngredients = useMemo(
    () =>
      sortIngredientsByFamilyAndName(
        catalog.ingredients.filter((i) => i.id !== 'tomate' && i.id !== 'fromage')
      ),
    [catalog.ingredients]
  );

  const sortedCategories = useMemo(
    () => [...catalog.categories].sort((a, b) => a.order - b.order),
    [catalog.categories]
  );

  const enrichedPizzas = useMemo(() => {
    return catalog.pizzas.map((pizza) => {
      const resolved = resolvePizzaIngredients(pizza, ingredientsMap);
      const searchBlob = [
        pizza.name,
        pizza.badge,
        pizza.customIngredientsNote,
        ...resolved.items.map((i) => i.name),
      ]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      return {
        pizza,
        ...resolved,
        searchBlob,
      };
    });
  }, [catalog.pizzas, ingredientsMap]);

  const normalizedQuery = searchQuery
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const filteredByCategory = useMemo(() => {
    return sortedCategories
      .filter((cat) => selectedCategory === 'all' || cat.id === selectedCategory)
      .map((cat) => {
        const items = enrichedPizzas
          .filter((entry) => {
            if (entry.pizza.categoryId !== cat.id) return false;
            if (normalizedQuery && !entry.searchBlob.includes(normalizedQuery)) return false;
            if (quickFilter === 'tomate' && entry.pizza.base !== 'tomate' && entry.pizza.base !== 'au_choix') {
              return false;
            }
            if (quickFilter === 'creme' && entry.pizza.base !== 'creme' && entry.pizza.base !== 'au_choix') {
              return false;
            }
            if (quickFilter === 'vegetarian' && !entry.isVegetarian) return false;
            return true;
          })
          .sort((a, b) => a.pizza.order - b.pizza.order);

        return { category: cat, items };
      })
      .filter((group) => group.items.length > 0);
  }, [sortedCategories, selectedCategory, enrichedPizzas, normalizedQuery, quickFilter]);

  const totalDisplayed = filteredByCategory.reduce((acc, g) => acc + g.items.length, 0);

  return (
    <section id="carte" className="py-14 sm:py-20 px-4">
      <div className="mx-auto max-w-6xl">
        {/* En-tête */}
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="inline-block rounded-full bg-red-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-red-700 mb-3">
            Carte & Menus • Ø {catalog.generalInfo.pizzaDiameterCm} cm
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-stone-900 tracking-tight mb-3">
            Nos Pizzas Artisanales
          </h2>
          <p className="text-sm sm:text-base text-stone-600">
            Toutes nos pizzas font <strong>{catalog.generalInfo.pizzaDiameterCm} cm de diamètre</strong>.{' '}
            {catalog.generalInfo.cheeseBlendText}
          </p>
        </div>

        {/* Barre de recherche & filtres rapides */}
        <div className="bg-white rounded-2xl border border-stone-200/90 p-3.5 sm:p-4 shadow-xs mb-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher une pizza ou un ingrédient (ex : raclette, chèvre, saumon…)"
                className="w-full rounded-xl bg-stone-100/90 pl-10 pr-9 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-stone-400 hover:text-stone-700"
                  aria-label="Effacer la recherche"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 md:pb-0">
              {(
                [
                  { id: 'all', label: 'Toutes' },
                  { id: 'tomate', label: '🍅 Base Tomate' },
                  { id: 'creme', label: '🥛 Base Crème' },
                  { id: 'vegetarian', label: '🌿 Végétariennes' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setQuickFilter(f.id)}
                  className={`shrink-0 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition ${
                    quickFilter === f.id
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Navigation par catégorie horizontale sticky sur mobile (calée juste sous la navbar + bandeau) */}
        <div
          style={{ top: 'var(--sticky-header-h, 61px)' }}
          className="sticky z-30 -mx-4 px-4 py-2.5 bg-[#faf7f2]/95 backdrop-blur-md border-b border-stone-200/70 mb-8"
        >
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs sm:text-sm font-bold transition ${
                selectedCategory === 'all'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'bg-white border border-stone-200 text-stone-700 hover:border-stone-300'
              }`}
            >
              Toutes les catégories ({catalog.pizzas.length})
            </button>
            {sortedCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id === selectedCategory ? 'all' : cat.id)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs sm:text-sm font-bold transition ${
                  selectedCategory === cat.id
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'bg-white border border-stone-200 text-stone-700 hover:border-stone-300'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Résultats des pizzas */}
        {totalDisplayed === 0 ? (
          <div className="rounded-2xl bg-white border border-stone-200 p-10 text-center">
            <p className="text-base font-bold text-stone-800 mb-1">
              Aucune pizza ne correspond à vos filtres actuels.
            </p>
            <p className="text-sm text-stone-500 mb-4">
              Essayez d’effacer votre recherche ou de réinitialiser les filtres.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setQuickFilter('all');
                setSelectedCategory('all');
              }}
              className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
            >
              Afficher toute la carte
            </button>
          </div>
        ) : (
          <div className="space-y-12">
            {filteredByCategory.map(({ category, items }) => (
              <div key={category.id}>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 border-b-2 border-stone-900/10 pb-3 mb-5">
                  <div>
                    <h3 className="text-2xl font-black text-stone-900">{category.name}</h3>
                    {category.description && (
                      <p className="text-sm text-stone-500 mt-0.5">{category.description}</p>
                    )}
                  </div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                    {items.length} {items.length > 1 ? 'recettes' : 'recette'}
                  </span>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map(({ pizza, items: ingItems, isVegetarian }) => {
                    return (
                      <article
                        key={pizza.id}
                        className={`group relative flex flex-col justify-between rounded-2xl bg-white p-4 sm:p-5 border transition ${
                          pizza.badge
                            ? 'border-red-300 shadow-sm hover:shadow-md'
                            : 'border-stone-200/90 shadow-2xs hover:border-stone-300 hover:shadow-sm'
                        }`}
                      >
                        <div>
                          {/* En-tête carte : nom + prix */}
                          <div className="flex items-start justify-between gap-3 mb-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h4 className="text-lg font-extrabold text-stone-900 leading-tight">
                                  {pizza.name}
                                </h4>
                                {isVegetarian && (
                                  <span
                                    title="Recette végétarienne"
                                    className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200"
                                  >
                                    <Leaf className="h-3 w-3" />
                                    Végé
                                  </span>
                                )}
                              </div>
                            </div>
                            <span className="shrink-0 rounded-xl bg-stone-900 px-3 py-1 text-base font-black text-white">
                              {formatPriceCents(pizza.priceCents)}
                            </span>
                          </div>

                          {/* Badges */}
                          <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                pizza.base === 'creme'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200/70'
                                  : pizza.base === 'au_choix'
                                  ? 'bg-purple-50 text-purple-800 border border-purple-200/70'
                                  : 'bg-red-50 text-red-700 border border-red-200/60'
                              }`}
                            >
                              {BASE_LABELS[pizza.base]}
                            </span>

                            {pizza.badge && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                                <Sparkles className="h-3 w-3" />
                                {pizza.badge}
                              </span>
                            )}
                          </div>

                          {/* Liste des ingrédients */}
                          <p className="text-sm text-stone-600 leading-relaxed">
                            {ingItems.map((ing, idx) => (
                              <span key={ing.id}>
                                {idx === 0 ? ing.name : ing.name.toLowerCase()}
                                {idx < ingItems.length - 1 ? ', ' : ''}
                              </span>
                            ))}
                            {pizza.customIngredientsNote && (
                              <span className="font-semibold text-stone-800">
                                {ingItems.length > 0 ? ' ' : ''}
                                {pizza.customIngredientsNote}
                              </span>
                            )}
                          </p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Encarts Suppléments & Plaques 60 toasts */}
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {/* Suppléments */}
          <div className="rounded-2xl bg-white border border-stone-200 p-6 shadow-2xs">
            <div className="flex items-start gap-3 mb-3">
              <span className="rounded-xl bg-red-50 p-2.5 text-red-600 shrink-0">
                <PlusCircle className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-lg font-extrabold text-stone-900">Suppléments & Personnalisation</h3>
                <p className="text-sm text-stone-500">
                  Envie d’ajouter un ingrédient supplémentaire sur votre pizza {catalog.generalInfo.pizzaDiameterCm} cm ?
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 my-4">
              <div className="rounded-xl bg-stone-50 border border-stone-200/80 p-3.5">
                <p className="text-xs font-semibold text-stone-500 uppercase">Viande, Poisson ou Fromage</p>
                <p className="text-xl font-black text-stone-900 mt-0.5">
                  + {formatPriceCents(catalog.generalInfo.meatCheeseExtraCents)}
                </p>
              </div>
              <div className="rounded-xl bg-stone-50 border border-stone-200/80 p-3.5">
                <p className="text-xs font-semibold text-stone-500 uppercase">Autres suppléments</p>
                <p className="text-xl font-black text-stone-900 mt-0.5">
                  + {formatPriceCents(catalog.generalInfo.otherExtraCents)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowIngredientsDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:text-red-700"
            >
              {showIngredientsDrawer ? (
                <>
                  <ChevronUp className="h-4 w-4" /> Masquer la liste des ingrédients
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" /> Voir tous nos ingrédients (pour Fetonchoa / Cetoikivoa)
                </>
              )}
            </button>

            {showIngredientsDrawer && (
              <div className="mt-3 pt-3 border-t border-stone-100 flex flex-wrap gap-1.5">
                {sortedSupplementIngredients.map((ing) => {
                  const extraCents = getIngredientExtraPriceCents(
                    ing.category,
                    catalog.generalInfo
                  );
                  return (
                    <span
                      key={ing.id}
                      className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700"
                    >
                      {ing.name} (+{formatPriceCents(extraCents)})
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Plaques 60 toasts */}
          <div className="rounded-2xl bg-gradient-to-br from-stone-900 to-stone-800 text-white p-6 shadow-sm">
            <div className="flex items-start gap-3 mb-4">
              <span className="rounded-xl bg-red-600/25 border border-red-500/40 p-2.5 text-red-400 shrink-0">
                <PartyPopper className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-lg font-extrabold text-white">{STATIC_TRAYS_CONTENT.title}</h3>
                <p className="text-sm text-stone-300">
                  Idéal pour vos apéritifs, anniversaires, fêtes de famille ou événements associatifs !
                </p>
              </div>
            </div>

            <div className="space-y-2.5 mb-4">
              {catalog.generalInfo.traysInfo.items.map((tray) => (
                <div
                  key={tray.id}
                  className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 border border-white/10"
                >
                  <span className="font-bold text-sm sm:text-base">{tray.name}</span>
                  <span className="rounded-lg bg-amber-400 px-2.5 py-1 text-sm font-black text-stone-950">
                    {formatPriceCents(tray.priceCents)}
                  </span>
                </div>
              ))}
            </div>

            <p className="text-xs sm:text-sm text-amber-300 font-semibold">
              ⏰ {STATIC_TRAYS_CONTENT.notice}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
