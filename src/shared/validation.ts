import { DEFAULT_CATALOG } from './defaultCatalog';
import { parseOpenHolidayEntry, parseSpecialHoursString } from './scheduleUtils';
import { formatPhoneForDisplay } from './textFormat';
import type {
  AnnouncementInput,
  CatalogData,
  CategoryItem,
  DaySchedule,
  FrenchHolidayId,
  IngredientItem,
  PizzaItem,
  TrayItem,
} from './types';

export const CUSTOM_INFO_TITLE_MAX_LEN = 35;
export const CUSTOM_INFO_MESSAGE_MAX_LEN = 250;

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Nettoie et reconstruit strictement un objet CatalogData clé par clé
 * afin d'éliminer toute clé obsolète issue d'une ancienne sauvegarde (ex: distributor, story, visible, etc.)
 * et de correspondre exactement au schéma strict `hasOnly(...)` de `firestore.rules`.
 */
export function sanitizeCatalogData(raw: Partial<CatalogData> | undefined | null): CatalogData {
  const fallback = DEFAULT_CATALOG;
  if (!raw) return JSON.parse(JSON.stringify(fallback)) as CatalogData;

  const categories: CategoryItem[] = Array.isArray(raw.categories)
    ? raw.categories.map((c, idx) => ({
        id: String(c.id ?? `cat-${idx + 1}`),
        name: String(c.name ?? ''),
        description: String(c.description ?? ''),
        order: Math.round(Number(c.order ?? idx + 1)),
      }))
    : fallback.categories;

  const ingredients: IngredientItem[] = Array.isArray(raw.ingredients)
    ? raw.ingredients.map((i, idx) => ({
        id: String(i.id ?? `ing-${idx + 1}`),
        name: String(i.name ?? ''),
        category: i.category ?? 'sauce_autre',
        isVegetarian: Boolean(i.isVegetarian),
      }))
    : fallback.ingredients;

  const pizzas: PizzaItem[] = Array.isArray(raw.pizzas)
    ? raw.pizzas.map((p, idx) => ({
        id: String(p.id ?? `pizza-${idx + 1}`),
        name: String(p.name ?? ''),
        categoryId: String(p.categoryId ?? categories[0]?.id ?? 'traditionnels'),
        base: p.base ?? 'tomate',
        ingredientIds: Array.isArray(p.ingredientIds) ? p.ingredientIds.map(String) : [],
        customIngredientsNote: String(p.customIngredientsNote ?? ''),
        priceCents: Math.round(Number(p.priceCents ?? 1000)),
        badge: String(p.badge ?? ''),
        order: Math.round(Number(p.order ?? idx + 1)),
      }))
    : fallback.pizzas;

  const rawInfo = raw.generalInfo;
  const rawTrays = rawInfo?.traysInfo?.items;
  const traysItems: TrayItem[] = Array.isArray(rawTrays)
    ? rawTrays.map((t, idx) => ({
        id: String(t.id ?? `plaque-${idx + 1}`),
        name: String(t.name ?? ''),
        priceCents: Math.round(Number(t.priceCents ?? 2500)),
      }))
    : fallback.generalInfo.traysInfo.items;

  const schedule: DaySchedule[] =
    Array.isArray(rawInfo?.schedule) && rawInfo.schedule.length === 7
      ? rawInfo.schedule.map((d, idx) => ({
          dayIndex: Math.round(Number(d.dayIndex ?? idx + 1)),
          dayName: String(d.dayName ?? fallback.generalInfo.schedule[idx].dayName),
          closed: Boolean(d.closed),
          lunch:
            d.lunch && d.lunch.open && d.lunch.close
              ? { open: String(d.lunch.open), close: String(d.lunch.close) }
              : null,
          dinner:
            d.dinner && d.dinner.open && d.dinner.close
              ? { open: String(d.dinner.open), close: String(d.dinner.close) }
              : null,
        }))
      : fallback.generalInfo.schedule;

  const openHolidays: FrenchHolidayId[] = Array.isArray(rawInfo?.openHolidays)
    ? (rawInfo.openHolidays.filter((h) => typeof h === 'string') as FrenchHolidayId[])
    : [];

  const rawContact = rawInfo?.contact;
  const defContact = fallback.generalInfo.contact;

  const rawDirectionsUrl = String(rawContact?.mapsDirectionsUrl ?? '').trim();
  const mapsDirectionsUrl =
    !rawDirectionsUrl || rawDirectionsUrl.includes('google.com/maps/dir/')
      ? defContact.mapsDirectionsUrl
      : rawDirectionsUrl;

  return {
    categories,
    ingredients,
    pizzas,
    generalInfo: {
      pizzaDiameterCm: Math.round(
        Number(rawInfo?.pizzaDiameterCm ?? fallback.generalInfo.pizzaDiameterCm)
      ),
      cheeseBlendText:
        String(rawInfo?.cheeseBlendText ?? fallback.generalInfo.cheeseBlendText).trim() ||
        fallback.generalInfo.cheeseBlendText,
      meatCheeseExtraCents: Math.round(
        Number(rawInfo?.meatCheeseExtraCents ?? fallback.generalInfo.meatCheeseExtraCents)
      ),
      otherExtraCents: Math.round(
        Number(rawInfo?.otherExtraCents ?? fallback.generalInfo.otherExtraCents)
      ),
      traysInfo: {
        items: traysItems,
      },
      schedule,
      openHolidays,
      contact: {
        phone: formatPhoneForDisplay(String(rawContact?.phone ?? defContact.phone)),
        addressLine1: String(rawContact?.addressLine1 ?? defContact.addressLine1),
        addressLine2: String(rawContact?.addressLine2 ?? defContact.addressLine2),
        mapsEmbedUrl: String(rawContact?.mapsEmbedUrl ?? defContact.mapsEmbedUrl),
        mapsDirectionsUrl,
        googleReviewsUuid: String(rawContact?.googleReviewsUuid ?? defContact.googleReviewsUuid),
      },
    },
  };
}

export function validateCatalogBeforeSave(catalog: CatalogData): string | null {
  if (catalog.categories.length < 1 || catalog.categories.length > 30) {
    return 'Le catalogue doit contenir entre 1 et 30 catégories.';
  }
  if (catalog.ingredients.length < 1 || catalog.ingredients.length > 200) {
    return 'Le catalogue doit contenir entre 1 et 200 ingrédients.';
  }
  if (catalog.pizzas.length < 1 || catalog.pizzas.length > 150) {
    return 'Le catalogue doit contenir entre 1 et 150 pizzas.';
  }

  for (const cat of catalog.categories) {
    if (!cat.name.trim() || cat.name.length > 80) {
      return `Nom de catégorie invalide : "${cat.name}".`;
    }
    if (cat.description.length > 140) {
      return `La description de la catégorie "${cat.name}" dépasse 140 caractères.`;
    }
  }

  for (const ing of catalog.ingredients) {
    if (!ing.name.trim() || ing.name.length > 80) {
      return `Nom d'ingrédient invalide : "${ing.name}".`;
    }
  }

  const catIds = new Set(catalog.categories.map((c) => c.id));
  for (const pizza of catalog.pizzas) {
    if (!pizza.name.trim() || pizza.name.length > 80) {
      return `Nom de pizza invalide : "${pizza.name}".`;
    }
    if (!catIds.has(pizza.categoryId)) {
      return `La pizza "${pizza.name}" est associée à une catégorie inexistante.`;
    }
    if (pizza.priceCents < 100 || pizza.priceCents > 15000) {
      return `Le prix de la pizza "${pizza.name}" doit être compris entre 1,00 € et 150,00 €.`;
    }
    if (pizza.badge.length > 35) {
      return `Le badge de la pizza "${pizza.name}" dépasse 35 caractères.`;
    }
    if (pizza.customIngredientsNote.length > 140) {
      return `La précision sur la recette de "${pizza.name}" dépasse 140 caractères.`;
    }
  }

  if (
    !Number.isFinite(catalog.generalInfo.pizzaDiameterCm) ||
    catalog.generalInfo.pizzaDiameterCm < 15 ||
    catalog.generalInfo.pizzaDiameterCm > 60
  ) {
    return 'Le diamètre des pizzas doit être compris entre 15 et 60 cm.';
  }

  if (
    catalog.generalInfo.meatCheeseExtraCents < 0 ||
    catalog.generalInfo.meatCheeseExtraCents > 5000 ||
    catalog.generalInfo.otherExtraCents < 0 ||
    catalog.generalInfo.otherExtraCents > 5000
  ) {
    return 'Le prix des suppléments doit être compris entre 0,00 € et 50,00 €.';
  }

  if (catalog.generalInfo.traysInfo.items.length > 20) {
    return 'Le nombre de plaques apéritives est limité à 20.';
  }
  for (const tray of catalog.generalInfo.traysInfo.items) {
    if (!tray.name.trim() || tray.name.length > 80) {
      return `Nom de plaque invalide : "${tray.name}".`;
    }
  }

  if (catalog.generalInfo.schedule.length !== 7) {
    return 'La grille horaire doit comporter exactement les 7 jours de la semaine.';
  }

  const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const day of catalog.generalInfo.schedule) {
    if (day.closed) continue;
    if (day.lunch) {
      if (!timeRegex.test(day.lunch.open) || !timeRegex.test(day.lunch.close) || day.lunch.open >= day.lunch.close) {
        return `Horaires du midi invalides pour ${day.dayName} (${day.lunch.open} → ${day.lunch.close}).`;
      }
    }
    if (day.dinner) {
      if (!timeRegex.test(day.dinner.open) || !timeRegex.test(day.dinner.close) || day.dinner.open >= day.dinner.close) {
        return `Horaires du soir invalides pour ${day.dayName} (${day.dinner.open} → ${day.dinner.close}).`;
      }
    }
  }

  const { contact } = catalog.generalInfo;
  if (!contact.phone.trim() || !contact.addressLine1.trim() || !contact.addressLine2.trim()) {
    return 'Les coordonnées de contact (téléphone, rue, code postal/ville) ne peuvent pas être vides.';
  }
  if (contact.phone.length > 40 || contact.addressLine1.length > 160 || contact.addressLine2.length > 160) {
    return 'Les coordonnées de contact dépassent la longueur maximale autorisée.';
  }
  if (!/^0[1-9]\d{8}$/.test(contact.phone.replace(/\s/g, ''))) {
    return 'Le téléphone doit comporter 10 chiffres et commencer par 01 à 09 (ex : 04 72 19 66 37).';
  }

  if (
    !Array.isArray(catalog.generalInfo.openHolidays) ||
    catalog.generalInfo.openHolidays.length > 15
  ) {
    return 'Liste des jours fériés invalide.';
  }

  for (const rawEntry of catalog.generalInfo.openHolidays) {
    const parsed = parseOpenHolidayEntry(rawEntry);
    if (parsed.lunch) {
      if (
        !timeRegex.test(parsed.lunch.open) ||
        !timeRegex.test(parsed.lunch.close) ||
        parsed.lunch.open >= parsed.lunch.close
      ) {
        return `Horaires du midi invalides pour le jour férié "${parsed.id}".`;
      }
    }
    if (parsed.dinner) {
      if (
        !timeRegex.test(parsed.dinner.open) ||
        !timeRegex.test(parsed.dinner.close) ||
        parsed.dinner.open >= parsed.dinner.close
      ) {
        return `Horaires du soir invalides pour le jour férié "${parsed.id}".`;
      }
    }
  }

  return null;
}

export function validateAnnouncementInput(input: AnnouncementInput): string | null {
  if (!DATE_ONLY_REGEX.test(input.startDate) || !DATE_ONLY_REGEX.test(input.endDate)) {
    return 'Veuillez choisir des dates de début et de fin valides.';
  }
  if (input.endDate < input.startDate) {
    return 'La date de fin doit être égale ou postérieure à la date de début.';
  }

  if (input.kind === 'closure') {
    if (
      !Number.isInteger(input.announceDaysBefore) ||
      input.announceDaysBefore < 0 ||
      input.announceDaysBefore > 10
    ) {
      return 'Le préavis doit être compris entre 0 et 10 jours.';
    }
  } else if (input.kind === 'distributor_state') {
    if (
      input.distributorState !== 'maintenance' &&
      input.distributorState !== 'available_notice'
    ) {
      return 'Veuillez choisir un état valide pour le distributeur.';
    }
  } else if (input.kind === 'custom_info') {
    if (!input.title.trim() || input.title.trim().length > CUSTOM_INFO_TITLE_MAX_LEN) {
      return `Le titre doit contenir entre 1 et ${CUSTOM_INFO_TITLE_MAX_LEN} caractères.`;
    }
    if (!input.message.trim() || input.message.trim().length > CUSTOM_INFO_MESSAGE_MAX_LEN) {
      return `Le texte doit contenir entre 1 et ${CUSTOM_INFO_MESSAGE_MAX_LEN} caractères.`;
    }
  } else if (input.kind === 'special_hours') {
    if (
      !Number.isInteger(input.announceDaysBefore) ||
      input.announceDaysBefore < 0 ||
      input.announceDaysBefore > 10
    ) {
      return 'Le préavis doit être compris entre 0 et 10 jours.';
    }
    if (input.title.trim().length > CUSTOM_INFO_TITLE_MAX_LEN) {
      return `Le titre ne peut pas dépasser ${CUSTOM_INFO_TITLE_MAX_LEN} caractères.`;
    }
    const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
    const { lunch, dinner } = parseSpecialHoursString(input.message);
    if (lunch && dinner && lunch.close > dinner.open) {
      return 'Le service du soir doit commencer après celui du midi.';
    }
    if (!lunch && !dinner) {
      return 'Veuillez activer au moins un créneau horaire (Midi ou Soir).';
    }
    if (lunch && (!timeRegex.test(lunch.open) || !timeRegex.test(lunch.close) || lunch.open >= lunch.close)) {
      return 'Horaires du midi invalides : la fermeture doit être postérieure à l’ouverture.';
    }
    if (dinner && (!timeRegex.test(dinner.open) || !timeRegex.test(dinner.close) || dinner.open >= dinner.close)) {
      return 'Horaires du soir invalides : la fermeture doit être postérieure à l’ouverture.';
    }
  } else {
    return 'Type de message inconnu.';
  }

  return null;
}
