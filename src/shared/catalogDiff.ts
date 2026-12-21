import { formatPriceCents } from './scheduleUtils';
import type { CatalogData, CatalogReleaseRecord } from './types';

export const MAX_BACKUPS_TO_KEEP = 3;

/**
 * Retourne la liste des anciens backups à supprimer automatiquement afin de ne conserver
 * que les `maxKeep` (3 par défaut) versions historiques/actives les plus récentes.
 * - Les versions programmées dans le futur (`published` et `effectiveAtMs > nowMs`) ne sont jamais supprimées.
 * - La version actuellement en ligne sur le site n'est jamais supprimée.
 */
export function selectBackupsToPrune(
  releases: CatalogReleaseRecord[],
  nowMs: number = Date.now(),
  maxKeep: number = MAX_BACKUPS_TO_KEEP
): CatalogReleaseRecord[] {
  const nonFuture = releases.filter(
    (r) => !(r.status === 'published' && r.effectiveAtMs > nowMs)
  );
  if (nonFuture.length <= maxKeep) return [];

  const activeLive = nonFuture
    .filter((r) => r.status === 'published' && r.effectiveAtMs <= nowMs)
    .sort((a, b) => b.effectiveAtMs - a.effectiveAtMs || b.versionNumber - a.versionNumber)[0];

  const sortedHistory = [...nonFuture].sort((a, b) => {
    if (activeLive) {
      if (a.id === activeLive.id) return -1;
      if (b.id === activeLive.id) return 1;
    }
    return b.versionNumber - a.versionNumber || b.createdAtMs - a.createdAtMs;
  });

  return sortedHistory.slice(Math.max(1, maxKeep));
}

export interface DiffEntry {
  scope: 'pizza' | 'categorie' | 'ingredient' | 'infos';
  action: 'added' | 'removed' | 'modified';
  label: string;
  detail: string;
}

export interface CatalogDiffReport {
  hasChanges: boolean;
  totalChanges: number;
  autoSummary: string;
  entries: DiffEntry[];
}

export function diffCatalogs(before: CatalogData, after: CatalogData): CatalogDiffReport {
  const entries: DiffEntry[] = [];

  // 1. Pizzas
  const beforePizzas = new Map(before.pizzas.map((p) => [p.id, p]));
  const afterPizzas = new Map(after.pizzas.map((p) => [p.id, p]));

  for (const [id, pAfter] of afterPizzas) {
    const pBefore = beforePizzas.get(id);
    if (!pBefore) {
      entries.push({
        scope: 'pizza',
        action: 'added',
        label: `Pizza « ${pAfter.name} » ajoutée`,
        detail: `${formatPriceCents(pAfter.priceCents)}`,
      });
      continue;
    }

    const changes: string[] = [];
    if (pBefore.name !== pAfter.name) {
      changes.push(`nom: ${pBefore.name} → ${pAfter.name}`);
    }
    if (pBefore.priceCents !== pAfter.priceCents) {
      changes.push(`prix: ${formatPriceCents(pBefore.priceCents)} → ${formatPriceCents(pAfter.priceCents)}`);
    }
    if (pBefore.categoryId !== pAfter.categoryId) {
      changes.push('catégorie changée');
    }
    if (pBefore.base !== pAfter.base) {
      changes.push(`base: ${pBefore.base} → ${pAfter.base}`);
    }
    if (pBefore.ingredientIds.join(',') !== pAfter.ingredientIds.join(',') || pBefore.customIngredientsNote !== pAfter.customIngredientsNote) {
      changes.push('recette/ingrédients modifiés');
    }
    if (pBefore.badge !== pAfter.badge) {
      changes.push(`badge: "${pBefore.badge}" → "${pAfter.badge}"`);
    }
    if (pBefore.order !== pAfter.order) {
      changes.push(`ordre d’affichage: #${pBefore.order} → #${pAfter.order}`);
    }

    if (changes.length > 0) {
      entries.push({
        scope: 'pizza',
        action: 'modified',
        label: `Pizza « ${pAfter.name} »`,
        detail: changes.join(' • '),
      });
    }
  }

  for (const [id, pBefore] of beforePizzas) {
    if (!afterPizzas.has(id)) {
      entries.push({
        scope: 'pizza',
        action: 'removed',
        label: `Pizza « ${pBefore.name} » supprimée`,
        detail: `était à ${formatPriceCents(pBefore.priceCents)}`,
      });
    }
  }

  // 2. Catégories
  const beforeCats = new Map(before.categories.map((c) => [c.id, c]));
  const afterCats = new Map(after.categories.map((c) => [c.id, c]));

  for (const [id, cAfter] of afterCats) {
    const cBefore = beforeCats.get(id);
    if (!cBefore) {
      entries.push({
        scope: 'categorie',
        action: 'added',
        label: `Catégorie « ${cAfter.name} » ajoutée`,
        detail: '',
      });
    } else if (JSON.stringify(cBefore) !== JSON.stringify(cAfter)) {
      entries.push({
        scope: 'categorie',
        action: 'modified',
        label: `Catégorie « ${cAfter.name} » modifiée`,
        detail: cBefore.name !== cAfter.name ? `renommée depuis ${cBefore.name}` : 'ordre/visibilité/description',
      });
    }
  }
  for (const [id, cBefore] of beforeCats) {
    if (!afterCats.has(id)) {
      entries.push({
        scope: 'categorie',
        action: 'removed',
        label: `Catégorie « ${cBefore.name} » supprimée`,
        detail: '',
      });
    }
  }

  // 3. Ingrédients
  const beforeIngs = new Map(before.ingredients.map((i) => [i.id, i]));
  const afterIngs = new Map(after.ingredients.map((i) => [i.id, i]));

  for (const [id, iAfter] of afterIngs) {
    const iBefore = beforeIngs.get(id);
    if (!iBefore) {
      entries.push({
        scope: 'ingredient',
        action: 'added',
        label: `Ingrédient « ${iAfter.name} » ajouté`,
        detail: '',
      });
    } else if (JSON.stringify(iBefore) !== JSON.stringify(iAfter)) {
      const details: string[] = [];
      if (iBefore.name !== iAfter.name) {
        details.push(`renommé depuis ${iBefore.name}`);
      }
      if (iBefore.category !== iAfter.category) {
        details.push(`famille: ${iBefore.category} → ${iAfter.category}`);
      }
      if (iBefore.isVegetarian !== iAfter.isVegetarian) {
        details.push(iAfter.isVegetarian ? 'marqué végé' : 'non végé');
      }
      entries.push({
        scope: 'ingredient',
        action: 'modified',
        label: `Ingrédient « ${iAfter.name} »`,
        detail: details.join(' • ') || 'propriétés modifiées',
      });
    }
  }
  for (const [id, iBefore] of beforeIngs) {
    if (!afterIngs.has(id)) {
      entries.push({
        scope: 'ingredient',
        action: 'removed',
        label: `Ingrédient « ${iBefore.name} » supprimé`,
        detail: '',
      });
    }
  }

  // 4. Infos générales (suppléments, plaques, horaires, distributeur, contact, histoire)
  if (
    before.generalInfo.meatCheeseExtraCents !== after.generalInfo.meatCheeseExtraCents ||
    before.generalInfo.otherExtraCents !== after.generalInfo.otherExtraCents ||
    before.generalInfo.pizzaDiameterCm !== after.generalInfo.pizzaDiameterCm ||
    before.generalInfo.cheeseBlendText !== after.generalInfo.cheeseBlendText
  ) {
    entries.push({
      scope: 'infos',
      action: 'modified',
      label: 'Tarifs des suppléments / infos pizzas modifiés',
      detail: `Viande/Fromage: ${formatPriceCents(after.generalInfo.meatCheeseExtraCents)} • Autres: ${formatPriceCents(after.generalInfo.otherExtraCents)}`,
    });
  }

  if (JSON.stringify(before.generalInfo.traysInfo) !== JSON.stringify(after.generalInfo.traysInfo)) {
    entries.push({
      scope: 'infos',
      action: 'modified',
      label: 'Plaques apéritives (60 toasts) modifiées',
      detail: after.generalInfo.traysInfo.items.map((t) => `${t.name}: ${formatPriceCents(t.priceCents)}`).join(', '),
    });
  }

  if (JSON.stringify(before.generalInfo.schedule) !== JSON.stringify(after.generalInfo.schedule)) {
    entries.push({
      scope: 'infos',
      action: 'modified',
      label: 'Horaires d’ouverture mis à jour',
      detail: 'Grille hebdomadaire modifiée',
    });
  }

  if (
    JSON.stringify([...(before.generalInfo.openHolidays ?? [])].sort()) !==
    JSON.stringify([...(after.generalInfo.openHolidays ?? [])].sort())
  ) {
    entries.push({
      scope: 'infos',
      action: 'modified',
      label: 'Ouverture les jours fériés modifiée',
      detail: `${after.generalInfo.openHolidays.length} jour(s) férié(s) ouvert(s)`,
    });
  }

  if (JSON.stringify(before.generalInfo.contact) !== JSON.stringify(after.generalInfo.contact)) {
    entries.push({
      scope: 'infos',
      action: 'modified',
      label: 'Coordonnées mises à jour',
      detail: '',
    });
  }

  const autoSummary =
    entries.length === 0
      ? 'Aucune modification détectée'
      : entries
          .slice(0, 3)
          .map((e) => (e.detail ? `${e.label} (${e.detail})` : e.label))
          .join(' ; ')
          .slice(0, 260) + (entries.length > 3 ? ` (+${entries.length - 3} autres)` : '');

  return {
    hasChanges: entries.length > 0,
    totalChanges: entries.length,
    autoSummary: autoSummary.slice(0, 295),
    entries,
  };
}
