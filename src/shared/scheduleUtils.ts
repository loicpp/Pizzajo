import type {
  CatalogData,
  DaySchedule,
  GeneralInfo,
  IngredientCategory,
  IngredientItem,
  PizzaItem,
  TimeSlot,
} from './types';

export const INGREDIENT_FAMILY_ORDER: Record<IngredientCategory, number> = {
  base: 1,
  fromage: 2,
  viande: 3,
  poisson: 4,
  legume: 5,
  sauce_autre: 6,
};

/**
 * Coût d'un ingrédient en supplément, déduit uniquement de sa famille :
 * - Viande, Fromage, Poisson & Fruits de mer -> meatCheeseExtraCents
 * - Autres familles (Légume, Base, Sauce / Condiment / Autre) -> otherExtraCents
 */
export function getIngredientExtraPriceCents(
  category: IngredientCategory,
  generalInfo: Pick<GeneralInfo, 'meatCheeseExtraCents' | 'otherExtraCents'>
): number {
  if (category === 'viande' || category === 'fromage' || category === 'poisson') {
    return generalInfo.meatCheeseExtraCents;
  }
  return generalInfo.otherExtraCents;
}

/**
 * Trie les ingrédients d'abord par famille, puis par ordre alphabétique français.
 */
export function sortIngredientsByFamilyAndName(ingredients: IngredientItem[]): IngredientItem[] {
  return [...ingredients].sort((a, b) => {
    const famDiff = INGREDIENT_FAMILY_ORDER[a.category] - INGREDIENT_FAMILY_ORDER[b.category];
    if (famDiff !== 0) return famDiff;
    return a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });
  });
}

export function formatPriceCents(cents: number): string {
  const euros = (cents / 100).toFixed(2).replace('.', ',');
  return `${euros} €`;
}

export function parseEurosToCents(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.').replace(/[^0-9.]/g, '');
  if (!normalized) return null;
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 500) return null;
  return Math.round(parsed * 100);
}

export function formatTimeSlot(slot: TimeSlot | null): string {
  if (!slot) return '';
  const fmt = (hhmm: string) => {
    const [h, m] = hhmm.split(':');
    return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}`;
  };
  return `${fmt(slot.open)} - ${fmt(slot.close)}`;
}

function hhmmToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number.parseInt(hStr ?? '0', 10);
  const m = Number.parseInt(mStr ?? '0', 10);
  return h * 60 + m;
}

export interface OpenStatusResult {
  isOpen: boolean;
  isExceptionalClosure: boolean;
  label: string;
  sublabel: string;
  currentDayIndex: number; // 1 = Lundi .. 7 = Dimanche
}

/**
 * Calcule l'état d'ouverture exact en fuseau horaire Europe/Paris,
 * en tenant compte d'une éventuelle annonce active de fermeture exceptionnelle.
 */
export function computeOpenStatus(
  schedule: DaySchedule[],
  options: {
    isPizzeriaExceptionallyClosedToday?: boolean;
    activeClosureTitle?: string;
    isOpenHolidayToday?: boolean;
    openHolidayTodayLabel?: string;
  } = {},
  nowDate: Date = new Date()
): OpenStatusResult {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(nowDate);

  const weekdayMap: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };

  const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hour = Number.parseInt(parts.find((p) => p.type === 'hour')?.value ?? '0', 10);
  const minute = Number.parseInt(parts.find((p) => p.type === 'minute')?.value ?? '0', 10);
  const currentDayIndex = weekdayMap[weekdayStr] ?? 1;
  const nowMinutes = (hour === 24 ? 0 : hour) * 60 + minute;

  if (options.isPizzeriaExceptionallyClosedToday) {
    return {
      isOpen: false,
      isExceptionalClosure: true,
      label: 'Fermeture exceptionnelle',
      sublabel: options.activeClosureTitle || 'Distributeur 24h/24 disponible juste à côté',
      currentDayIndex,
    };
  }

  const today = schedule.find((d) => d.dayIndex === currentDayIndex);
  if (!today || today.closed) {
    if (options.isOpenHolidayToday) {
      return {
        isOpen: true,
        isExceptionalClosure: false,
        label: `Ouverture spéciale (${options.openHolidayTodayLabel || 'Jour férié'})`,
        sublabel: 'Commandes au 04 72 19 66 37',
        currentDayIndex,
      };
    }
    return {
      isOpen: false,
      isExceptionalClosure: false,
      label: 'Pizzeria fermée aujourd’hui',
      sublabel: 'Distributeur 24h/24 disponible juste à côté',
      currentDayIndex,
    };
  }

  const checkSlot = (slot: TimeSlot | null): string | null => {
    if (!slot) return null;
    const start = hhmmToMinutes(slot.open);
    const end = hhmmToMinutes(slot.close);
    if (nowMinutes >= start && nowMinutes < end) {
      return slot.close.replace(':', 'h').replace('h00', 'h');
    }
    return null;
  };

  const lunchClose = checkSlot(today.lunch);
  if (lunchClose) {
    return {
      isOpen: true,
      isExceptionalClosure: false,
      label: `Ouvert ce midi jusqu’à ${lunchClose}`,
      sublabel: 'Commandes au 04 72 19 66 37',
      currentDayIndex,
    };
  }

  const dinnerClose = checkSlot(today.dinner);
  if (dinnerClose) {
    return {
      isOpen: true,
      isExceptionalClosure: false,
      label: `Ouvert ce soir jusqu’à ${dinnerClose}`,
      sublabel: 'Commandes au 04 72 19 66 37',
      currentDayIndex,
    };
  }

  // Pas encore ouvert sur un créneau à venir aujourd'hui ?
  if (today.lunch && nowMinutes < hhmmToMinutes(today.lunch.open)) {
    const nextOpen = today.lunch.open.replace(':', 'h').replace('h00', 'h');
    return {
      isOpen: false,
      isExceptionalClosure: false,
      label: `Fermé • Ouvre à ${nextOpen}`,
      sublabel: 'Distributeur disponible 24h/24 juste à côté',
      currentDayIndex,
    };
  }

  if (today.dinner && nowMinutes < hhmmToMinutes(today.dinner.open)) {
    const nextOpen = today.dinner.open.replace(':', 'h').replace('h00', 'h');
    return {
      isOpen: false,
      isExceptionalClosure: false,
      label: `Fermé • Ouvre ce soir à ${nextOpen}`,
      sublabel: 'Distributeur disponible 24h/24 juste à côté',
      currentDayIndex,
    };
  }

  return {
    isOpen: false,
    isExceptionalClosure: false,
    label: 'Pizzeria actuellement fermée',
    sublabel: 'Distributeur 24h/24 disponible juste à côté',
    currentDayIndex,
  };
}

export function resolvePizzaIngredients(
  pizza: PizzaItem,
  ingredientsMap: Map<string, IngredientItem>
): { items: IngredientItem[]; isVegetarian: boolean } {
  const items: IngredientItem[] = [];
  for (const id of pizza.ingredientIds) {
    const ing = ingredientsMap.get(id);
    if (ing) items.push(ing);
  }
  const isVegetarian = items.length > 0 && items.every((i) => i.isVegetarian);
  return { items, isVegetarian };
}

export function cloneCatalog(catalog: CatalogData): CatalogData {
  return JSON.parse(JSON.stringify(catalog)) as CatalogData;
}
