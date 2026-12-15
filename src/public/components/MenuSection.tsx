import { useMemo, useState } from 'react';
import { Leaf, Search, X } from 'lucide-react';
import {
  formatPriceCents,
  resolvePizzaIngredients,
} from '../../shared/scheduleUtils';
import { STATIC_TRAYS_CONTENT } from '../../shared/staticContent';
import type { CatalogData } from '../../shared/types';

export function MenuSection({ catalog }: { catalog: CatalogData }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyVegetarian, setOnlyVegetarian] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const ingredientsMap = useMemo(
    () => new Map(catalog.ingredients.map((i) => [i.id, i])),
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
            if (onlyVegetarian && !entry.isVegetarian) return false;
            return true;
          })
          .sort((a, b) => a.pizza.order - b.pizza.order);

        return { category: cat, items };
      })
      .filter((group) => group.items.length > 0);
  }, [sortedCategories, selectedCategory, enrichedPizzas, normalizedQuery, onlyVegetarian]);

  const totalDisplayed = filteredByCategory.reduce((acc, g) => acc + g.items.length, 0);

  return (
    <section id="carte" className="bg-white py-20 sm:py-28 px-4 sm:px-6">
      <div className="mx-auto max-w-5xl">
        {/* Titre centré souligné à la façon de lapizzajo.fr */}
        <div className="text-center mb-12">
          <h2 className="section-heading text-3xl sm:text-4xl text-[#242424]">Carte & Menus</h2>
        </div>

        {/* Recherche discrète + filtre Végétariennes + navigation légère par catégorie */}
        <div className="max-w-3xl mx-auto mb-14 space-y-5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <div className="relative flex-1 max-w-md mx-auto sm:mx-0 w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                type="search"
                maxLength={80}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher une pizza ou un ingrédient…"
                className="w-full rounded-full border border-stone-200 bg-stone-50/60 pl-10 pr-9 py-2 text-sm text-[#242424] placeholder:text-stone-400 focus:border-[#EB233C] focus:bg-white focus:outline-none transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                  aria-label="Effacer la recherche"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              aria-pressed={onlyVegetarian}
              onClick={() => setOnlyVegetarian((v) => !v)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition border ${
                onlyVegetarian
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
              }`}
            >
              <Leaf className="h-3.5 w-3.5" />
              <span>Végétariennes</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`pb-1 transition border-b-2 ${
                selectedCategory === 'all'
                  ? 'border-[#EB233C] font-semibold text-[#242424]'
                  : 'border-transparent text-stone-500 hover:text-[#242424]'
              }`}
            >
              Toute la carte
            </button>
            {sortedCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id === selectedCategory ? 'all' : cat.id)}
                className={`pb-1 transition border-b-2 ${
                  selectedCategory === cat.id
                    ? 'border-[#EB233C] font-semibold text-[#242424]'
                    : 'border-transparent text-stone-500 hover:text-[#242424]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Liste de restaurant aérée sur 2 colonnes */}
        {totalDisplayed === 0 ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-base text-stone-600">
              Aucune pizza ne correspond à votre recherche.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setOnlyVegetarian(false);
                setSelectedCategory('all');
              }}
              className="inline-block rounded-full border border-stone-300 px-5 py-2 text-sm text-stone-700 hover:border-[#EB233C] hover:text-[#EB233C] transition"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="space-y-16">
            {filteredByCategory.map(({ category, items }) => (
              <div key={category.id}>
                <div className="mb-7 pb-2 border-b border-stone-200/80">
                  <h3 className="font-script text-2xl sm:text-3xl text-[#1C1917]">
                    {category.name}
                  </h3>
                  {category.description && (
                    <p className="text-sm font-light text-stone-500 mt-1">{category.description}</p>
                  )}
                </div>

                <div className="grid md:grid-cols-2 gap-x-14 gap-y-7">
                  {items.map(({ pizza, items: ingItems, isVegetarian }) => {
                    const ingText = ingItems.map((ing) => ing.name.toLowerCase()).join(', ');
                    const needsChoicePrefix =
                      pizza.base === 'au_choix' &&
                      !pizza.customIngredientsNote.toLowerCase().includes('base');

                    return (
                      <div
                        key={pizza.id}
                        className="flex items-baseline justify-between gap-4 border-b border-dotted border-stone-200/70 pb-4"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-script text-xl text-[#242424] leading-snug">
                              {pizza.name}
                            </h4>
                            {isVegetarian && (
                              <span
                                title="Pizza végétarienne"
                                aria-label="Pizza végétarienne"
                                className="inline-flex items-center text-emerald-600"
                              >
                                <Leaf className="h-3.5 w-3.5" />
                              </span>
                            )}
                            {pizza.badge && (
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#EB233C]">
                                {pizza.badge}
                              </span>
                            )}
                          </div>

                          <p className="mt-1 text-sm font-light text-stone-600 leading-relaxed">
                            {needsChoicePrefix ? 'base au choix (tomate ou crème), ' : ''}
                            {ingText}
                            {pizza.customIngredientsNote
                              ? `${ingText ? ' ' : ''}${pizza.customIngredientsNote}`
                              : ''}
                          </p>
                        </div>

                        <span className="shrink-0 text-base sm:text-lg font-semibold text-[#242424] tabular-nums">
                          {formatPriceCents(pizza.priceCents)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pied de carte structuré et aligné : Format & Suppléments / Plaques 60 toasts */}
        <div className="mt-20 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-stone-200/80 bg-[#FAF8F6] p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <h3 className="font-script text-2xl text-[#1C1917] pb-2.5 mb-4 border-b border-stone-200/80">
                Format & Suppléments
              </h3>
              <div className="divide-y divide-stone-200/60 text-sm">
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <span className="text-stone-600 font-light">Diamètre des pizzas</span>
                  <span className="font-semibold text-[#242424] tabular-nums">
                    {catalog.generalInfo.pizzaDiameterCm} cm
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <span className="text-stone-600 font-light">
                    Supplément viande, poisson ou fromage
                  </span>
                  <span className="font-semibold text-[#242424] tabular-nums shrink-0">
                    + {formatPriceCents(catalog.generalInfo.meatCheeseExtraCents)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <span className="text-stone-600 font-light">Autre supplément</span>
                  <span className="font-semibold text-[#242424] tabular-nums shrink-0">
                    + {formatPriceCents(catalog.generalInfo.otherExtraCents)}
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-4 pt-3 border-t border-stone-200/60 text-xs text-stone-500 font-light">
              {catalog.generalInfo.cheeseBlendText}
            </p>
          </div>

          {catalog.generalInfo.traysInfo.items.length > 0 && (
            <div className="rounded-2xl border border-stone-200/80 bg-[#FAF8F6] p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <h3 className="font-script text-2xl text-[#1C1917] pb-2.5 mb-4 border-b border-stone-200/80">
                  {STATIC_TRAYS_CONTENT.title}
                </h3>
                <div className="divide-y divide-stone-200/60 text-sm">
                  {catalog.generalInfo.traysInfo.items.map((tray) => (
                    <div
                      key={tray.id}
                      className="flex items-baseline justify-between gap-4 py-2.5"
                    >
                      <span className="text-stone-700 font-normal">{tray.name}</span>
                      <span className="font-semibold text-[#242424] tabular-nums shrink-0">
                        {formatPriceCents(tray.priceCents)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="mt-4 pt-3 border-t border-stone-200/60 text-xs text-stone-500 font-light">
                {STATIC_TRAYS_CONTENT.notice}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
