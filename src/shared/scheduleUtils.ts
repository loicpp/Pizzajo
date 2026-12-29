import type {
  CatalogData,
  DaySchedule,
  FrenchHolidayId,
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
  const cleaned = raw.trim().replace(/€/g, '').replace(/\s+/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const parsed = Number.parseFloat(cleaned);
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

export interface ParsedOpenHoliday {
  id: FrenchHolidayId;
  lunch: TimeSlot | null;
  dinner: TimeSlot | null;
  hasExplicitSchedule: boolean;
}

function parseSlotToken(token: string | undefined): TimeSlot | null {
  if (!token) return null;
  const parts = token.split('-');
  if (parts.length !== 2) return null;
  const [open, close] = parts;
  if (!/^\d{2}:\d{2}$/.test(open) || !/^\d{2}:\d{2}$/.test(close)) return null;
  return { open, close };
}

export function parseOpenHolidayEntry(entry: string): ParsedOpenHoliday {
  const atIdx = entry.indexOf('@');
  if (atIdx === -1) {
    return {
      id: entry as FrenchHolidayId,
      lunch: null,
      dinner: null,
      hasExplicitSchedule: false,
    };
  }
  const id = entry.slice(0, atIdx) as FrenchHolidayId;
  const rest = entry.slice(atIdx + 1);
  const [lunchTok, dinnerTok] = rest.split('|');
  return {
    id,
    lunch: parseSlotToken(lunchTok),
    dinner: parseSlotToken(dinnerTok),
    hasExplicitSchedule: true,
  };
}

export function serializeOpenHolidayEntry(
  id: FrenchHolidayId,
  lunch: TimeSlot | null,
  dinner: TimeSlot | null
): string {
  const lStr = lunch ? `${lunch.open}-${lunch.close}` : '';
  const dStr = dinner ? `${dinner.open}-${dinner.close}` : '';
  return `${id}@${lStr}|${dStr}`;
}

export function parseSpecialHoursString(raw: string): {
  lunch: TimeSlot | null;
  dinner: TimeSlot | null;
} {
  const [lunchTok, dinnerTok] = (raw || '').split('|');
  return {
    lunch: parseSlotToken(lunchTok),
    dinner: parseSlotToken(dinnerTok),
  };
}

export function serializeSpecialHoursString(
  lunch: TimeSlot | null,
  dinner: TimeSlot | null
): string {
  const lStr = lunch ? `${lunch.open}-${lunch.close}` : '';
  const dStr = dinner ? `${dinner.open}-${dinner.close}` : '';
  return `${lStr}|${dStr}`;
}

export function formatHolidayHoursSummary(
  lunch: TimeSlot | null,
  dinner: TimeSlot | null
): string {
  const parts: string[] = [];
  if (lunch) parts.push(`Midi ${formatTimeSlot(lunch)}`);
  if (dinner) parts.push(`Soir ${formatTimeSlot(dinner)}`);
  return parts.join(' • ');
}

function hhmmToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number.parseInt(hStr ?? '0', 10);
  const m = Number.parseInt(mStr ?? '0', 10);
  return h * 60 + m;
}

export interface OpenStatusResult {
  detail: string;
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
    openHolidayTodayLunch?: TimeSlot | null;
    openHolidayTodayDinner?: TimeSlot | null;
    isSpecialHoursToday?: boolean;
    specialHoursTodayLabel?: string;
    specialHoursTodayLunch?: TimeSlot | null;
    specialHoursTodayDinner?: TimeSlot | null;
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
      detail: 'Fermeture exceptionnelle',
      sublabel: options.activeClosureTitle || 'Distributeur 24h/24 disponible juste à côté',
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

  const today = schedule.find((d) => d.dayIndex === currentDayIndex);
  if (options.isSpecialHoursToday) {
    const sLunch = options.specialHoursTodayLunch ?? null;
    const sDinner = options.specialHoursTodayDinner ?? null;
    const sLabel = options.specialHoursTodayLabel || 'Horaires exceptionnels';
    if (sLunch || sDinner) {
      const openUntil = checkSlot(sLunch) ?? checkSlot(sDinner);
      if (openUntil) {
        return {
          isOpen: true,
          isExceptionalClosure: false,
          label: `Ouverte (${sLabel})`,
          detail: `Jusqu’à ${openUntil} · ${sLabel}`,
          sublabel: `Ferme à ${openUntil} • Commandes au 04 72 19 66 37`,
          currentDayIndex,
        };
      }
      const nextSlot =
        sLunch && nowMinutes < hhmmToMinutes(sLunch.open)
          ? sLunch
          : sDinner && nowMinutes < hhmmToMinutes(sDinner.open)
          ? sDinner
          : null;
      return {
        isOpen: false,
        isExceptionalClosure: false,
        label: nextSlot
          ? `Ouvre à ${nextSlot.open.replace(':', 'h').replace('h00', 'h')} (${sLabel})`
          : `Fermée (${sLabel})`,
        detail: nextSlot ? `Réouverture à ${nextSlot.open.replace(':', 'h').replace('h00', 'h')} · ${sLabel}` : sLabel,
        sublabel: 'Distributeur 24h/24 disponible juste à côté',
        currentDayIndex,
      };
    }
  }

  if (options.isOpenHolidayToday) {
    const hLunch = options.openHolidayTodayLunch ?? null;
    const hDinner = options.openHolidayTodayDinner ?? null;
    if (hLunch || hDinner) {
      const openUntil = checkSlot(hLunch) ?? checkSlot(hDinner);
      if (openUntil) {
        return {
          isOpen: true,
          isExceptionalClosure: false,
          label: `Ouverte (${options.openHolidayTodayLabel || 'Jour férié'})`,
          detail: `Jusqu’à ${openUntil} · ${options.openHolidayTodayLabel || 'Jour férié'}`,
          sublabel: `Ferme à ${openUntil} • Commandes au 04 72 19 66 37`,
          currentDayIndex,
        };
      }
      const nextSlot =
        hLunch && nowMinutes < hhmmToMinutes(hLunch.open)
          ? hLunch
          : hDinner && nowMinutes < hhmmToMinutes(hDinner.open)
          ? hDinner
          : null;
      return {
        isOpen: false,
        isExceptionalClosure: false,
        label: nextSlot
          ? `Ouvre à ${nextSlot.open.replace(':', 'h').replace('h00', 'h')} (${options.openHolidayTodayLabel || 'Jour férié'})`
          : `Fermée (${options.openHolidayTodayLabel || 'Jour férié'})`,
        detail: nextSlot
          ? `Réouverture à ${nextSlot.open.replace(':', 'h').replace('h00', 'h')} · ${options.openHolidayTodayLabel || 'Jour férié'}`
          : options.openHolidayTodayLabel || 'Jour férié',
        sublabel: 'Distributeur 24h/24 disponible juste à côté',
        currentDayIndex,
      };
    }
    if (!today || today.closed) {
      return {
        isOpen: true,
        isExceptionalClosure: false,
        label: `Ouverture spéciale (${options.openHolidayTodayLabel || 'Jour férié'})`,
        detail: `Ouverture spéciale · ${options.openHolidayTodayLabel || 'Jour férié'}`,
        sublabel: 'Commandes au 04 72 19 66 37',
        currentDayIndex,
      };
    }
  }

  if (!today || today.closed) {
    return {
      isOpen: false,
      isExceptionalClosure: false,
      label: 'Pizzeria fermée aujourd’hui',
      detail: 'Toute la journée',
      sublabel: 'Distributeur 24h/24 disponible juste à côté',
      currentDayIndex,
    };
  }

  const lunchClose = checkSlot(today.lunch);
  if (lunchClose) {
    return {
      isOpen: true,
      isExceptionalClosure: false,
      label: `Ouverte ce midi jusqu’à ${lunchClose}`,
      detail: `Ce midi jusqu’à ${lunchClose}`,
      sublabel: 'Commandes au 04 72 19 66 37',
      currentDayIndex,
    };
  }

  const dinnerClose = checkSlot(today.dinner);
  if (dinnerClose) {
    return {
      isOpen: true,
      isExceptionalClosure: false,
      label: `Ouverte ce soir jusqu’à ${dinnerClose}`,
      detail: `Ce soir jusqu’à ${dinnerClose}`,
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
      label: `Fermée • Ouvre à ${nextOpen}`,
      detail: `Réouverture à ${nextOpen}`,
      sublabel: 'Distributeur disponible 24h/24 juste à côté',
      currentDayIndex,
    };
  }

  if (today.dinner && nowMinutes < hhmmToMinutes(today.dinner.open)) {
    const nextOpen = today.dinner.open.replace(':', 'h').replace('h00', 'h');
    return {
      isOpen: false,
      isExceptionalClosure: false,
      label: `Fermée • Ouvre ce soir à ${nextOpen}`,
      detail: `Réouverture ce soir à ${nextOpen}`,
      sublabel: 'Distributeur disponible 24h/24 juste à côté',
      currentDayIndex,
    };
  }

  return {
    isOpen: false,
    isExceptionalClosure: false,
    label: 'Pizzeria actuellement fermée',
    detail: 'Service terminé pour aujourd’hui',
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
