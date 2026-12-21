import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../defaultCatalog';
import {
  cloneCatalog,
  computeOpenStatus,
  formatPriceCents,
  getIngredientExtraPriceCents,
  parseEurosToCents,
  resolvePizzaIngredients,
  sortIngredientsByFamilyAndName,
} from '../scheduleUtils';
import {
  formatCategoryName,
  formatIngredientName,
  formatPizzaName,
} from '../textFormat';
import type { AnnouncementInput, CatalogData } from '../types';
import {
  CUSTOM_INFO_MESSAGE_MAX_LEN,
  CUSTOM_INFO_TITLE_MAX_LEN,
  sanitizeCatalogData,
  validateAnnouncementInput,
  validateCatalogBeforeSave,
} from '../validation';

describe('sanitizeCatalogData', () => {
  it('returns a deep clone of DEFAULT_CATALOG when given null or undefined', () => {
    const a = sanitizeCatalogData(null);
    const b = sanitizeCatalogData(undefined);
    expect(a).toEqual(DEFAULT_CATALOG);
    expect(a).not.toBe(DEFAULT_CATALOG);
    expect(b).toEqual(DEFAULT_CATALOG);
  });

  it('strips legacy/obsolete fields and normalizes missing or invalid nested properties', () => {
    const dirty = {
      ...cloneCatalog(DEFAULT_CATALOG),
      legacyExtra: 'should-be-removed',
      generalInfo: {
        ...cloneCatalog(DEFAULT_CATALOG).generalInfo,
        cheeseBlendText: '   ',
        schedule: DEFAULT_CATALOG.generalInfo.schedule.slice(0, 3), // invalid length -> fallback
        openHolidays: ['paques', 123 as unknown as 'paques', 'noel'],
        contact: {
          ...DEFAULT_CATALOG.generalInfo.contact,
          mapsDirectionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=old',
        },
      },
    } as unknown as Partial<CatalogData>;

    const clean = sanitizeCatalogData(dirty);
    expect((clean as unknown as Record<string, unknown>).legacyExtra).toBeUndefined();
    expect(clean.generalInfo.cheeseBlendText).toBe(DEFAULT_CATALOG.generalInfo.cheeseBlendText);
    expect(clean.generalInfo.schedule).toHaveLength(7);
    expect(clean.generalInfo.openHolidays).toEqual(['paques', 'noel']);
    expect(clean.generalInfo.contact.mapsDirectionsUrl).toBe(
      DEFAULT_CATALOG.generalInfo.contact.mapsDirectionsUrl
    );
  });

  it('preserves a custom non-google-dir mapsDirectionsUrl', () => {
    const dirty = cloneCatalog(DEFAULT_CATALOG);
    dirty.generalInfo.contact.mapsDirectionsUrl = 'https://maps.example.com/pizzajo';
    const clean = sanitizeCatalogData(dirty);
    expect(clean.generalInfo.contact.mapsDirectionsUrl).toBe('https://maps.example.com/pizzajo');
  });
});

describe('validateCatalogBeforeSave', () => {
  it('accepts DEFAULT_CATALOG', () => {
    expect(validateCatalogBeforeSave(DEFAULT_CATALOG)).toBeNull();
  });

  it('rejects empty or oversized categories/ingredients/pizzas arrays', () => {
    const emptyCat = cloneCatalog(DEFAULT_CATALOG);
    emptyCat.categories = [];
    expect(validateCatalogBeforeSave(emptyCat)).toMatch(/catégories/i);

    const tooManyCat = cloneCatalog(DEFAULT_CATALOG);
    tooManyCat.categories = Array.from({ length: 31 }, (_, i) => ({
      id: `c-${i}`,
      name: `Cat ${i}`,
      description: '',
      order: i + 1,
    }));
    expect(validateCatalogBeforeSave(tooManyCat)).toMatch(/catégories/i);

    const emptyIng = cloneCatalog(DEFAULT_CATALOG);
    emptyIng.ingredients = [];
    expect(validateCatalogBeforeSave(emptyIng)).toMatch(/ingrédients/i);

    const tooManyIng = cloneCatalog(DEFAULT_CATALOG);
    tooManyIng.ingredients = Array.from({ length: 201 }, (_, i) => ({
      id: `i-${i}`,
      name: `Ing ${i}`,
      category: 'legume',
      isVegetarian: true,
    }));
    expect(validateCatalogBeforeSave(tooManyIng)).toMatch(/ingrédients/i);

    const emptyPizzas = cloneCatalog(DEFAULT_CATALOG);
    emptyPizzas.pizzas = [];
    expect(validateCatalogBeforeSave(emptyPizzas)).toMatch(/pizzas/i);

    const tooManyPizzas = cloneCatalog(DEFAULT_CATALOG);
    tooManyPizzas.pizzas = Array.from({ length: 151 }, (_, i) => ({
      ...DEFAULT_CATALOG.pizzas[0],
      id: `p-${i}`,
      name: `Pizza ${i}`,
    }));
    expect(validateCatalogBeforeSave(tooManyPizzas)).toMatch(/pizzas/i);
  });

  it('rejects invalid category, ingredient, and pizza names', () => {
    const catBlank = cloneCatalog(DEFAULT_CATALOG);
    catBlank.categories[0].name = '   ';
    expect(validateCatalogBeforeSave(catBlank)).toMatch(/catégorie invalide/i);

    const ingTooLong = cloneCatalog(DEFAULT_CATALOG);
    ingTooLong.ingredients[0].name = 'a'.repeat(81);
    expect(validateCatalogBeforeSave(ingTooLong)).toMatch(/ingrédient invalide/i);

    const pizzaBlank = cloneCatalog(DEFAULT_CATALOG);
    pizzaBlank.pizzas[0].name = '';
    expect(validateCatalogBeforeSave(pizzaBlank)).toMatch(/pizza invalide/i);
  });

  it('rejects pizza referencing unknown category or out-of-bounds price', () => {
    const badCatRef = cloneCatalog(DEFAULT_CATALOG);
    badCatRef.pizzas[0].categoryId = 'inexistante';
    expect(validateCatalogBeforeSave(badCatRef)).toMatch(/catégorie inexistante/i);

    const tooCheap = cloneCatalog(DEFAULT_CATALOG);
    tooCheap.pizzas[0].priceCents = 99;
    expect(validateCatalogBeforeSave(tooCheap)).toMatch(/entre 1,00 € et 150,00 €/i);

    const tooExpensive = cloneCatalog(DEFAULT_CATALOG);
    tooExpensive.pizzas[0].priceCents = 15001;
    expect(validateCatalogBeforeSave(tooExpensive)).toMatch(/entre 1,00 € et 150,00 €/i);

    const exactBounds = cloneCatalog(DEFAULT_CATALOG);
    exactBounds.pizzas[0].priceCents = 100;
    exactBounds.pizzas[1].priceCents = 15000;
    expect(validateCatalogBeforeSave(exactBounds)).toBeNull();
  });

  it('rejects invalid schedule length or openHolidays > 15', () => {
    const badSchedule = cloneCatalog(DEFAULT_CATALOG);
    badSchedule.generalInfo.schedule = badSchedule.generalInfo.schedule.slice(0, 6);
    expect(validateCatalogBeforeSave(badSchedule)).toMatch(/7 jours/i);

    const badHolidays = cloneCatalog(DEFAULT_CATALOG);
    badHolidays.generalInfo.openHolidays = Array.from({ length: 16 }, () => 'noel');
    expect(validateCatalogBeforeSave(badHolidays)).toMatch(/jours fériés/i);
  });

  it('rejects incoherent schedule hours (open >= close) and empty contact fields', () => {
    const badLunch = cloneCatalog(DEFAULT_CATALOG);
    const thursday = badLunch.generalInfo.schedule.find((d) => d.dayIndex === 4)!;
    thursday.lunch = { open: '14:00', close: '11:00' };
    expect(validateCatalogBeforeSave(badLunch)).toMatch(/horaires du midi invalides/i);

    const badDinner = cloneCatalog(DEFAULT_CATALOG);
    const fri = badDinner.generalInfo.schedule.find((d) => d.dayIndex === 5)!;
    fri.dinner = { open: '21:00', close: '21:00' };
    expect(validateCatalogBeforeSave(badDinner)).toMatch(/horaires du soir invalides/i);

    const emptyPhone = cloneCatalog(DEFAULT_CATALOG);
    emptyPhone.generalInfo.contact.phone = '   ';
    expect(validateCatalogBeforeSave(emptyPhone)).toMatch(/coordonnées de contact/i);

    const longPhone = cloneCatalog(DEFAULT_CATALOG);
    longPhone.generalInfo.contact.phone = '0'.repeat(41);
    expect(validateCatalogBeforeSave(longPhone)).toMatch(/longueur maximale/i);

    const badCatDesc = cloneCatalog(DEFAULT_CATALOG);
    badCatDesc.categories[0].description = 'x'.repeat(141);
    expect(validateCatalogBeforeSave(badCatDesc)).toMatch(/140 caractères/i);

    const badBadge = cloneCatalog(DEFAULT_CATALOG);
    badBadge.pizzas[0].badge = 'b'.repeat(36);
    expect(validateCatalogBeforeSave(badBadge)).toMatch(/35 caractères/i);

    const badDiameter = cloneCatalog(DEFAULT_CATALOG);
    badDiameter.generalInfo.pizzaDiameterCm = 14;
    expect(validateCatalogBeforeSave(badDiameter)).toMatch(/entre 15 et 60 cm/i);

    const badExtra = cloneCatalog(DEFAULT_CATALOG);
    badExtra.generalInfo.meatCheeseExtraCents = 5001;
    expect(validateCatalogBeforeSave(badExtra)).toMatch(/entre 0,00 € et 50,00 €/i);

    const badTray = cloneCatalog(DEFAULT_CATALOG);
    badTray.generalInfo.traysInfo.items[0].name = '   ';
    expect(validateCatalogBeforeSave(badTray)).toMatch(/nom de plaque invalide/i);
  });
});

describe('validateAnnouncementInput', () => {
  const baseClosure: AnnouncementInput = {
    kind: 'closure',
    startDate: '2026-12-20',
    endDate: '2026-12-22',
    redirectToDistributor: true,
    announceDaysBefore: 3,
    distributorState: '',
    style: 'info',
    title: '',
    message: '',
  };

  it('validates date formats and ordering', () => {
    expect(
      validateAnnouncementInput({ ...baseClosure, startDate: '20/12/2026' })
    ).toMatch(/dates de début et de fin/i);
    expect(
      validateAnnouncementInput({ ...baseClosure, startDate: '2026-12-25', endDate: '2026-12-20' })
    ).toMatch(/date de fin/i);
    expect(
      validateAnnouncementInput({ ...baseClosure, startDate: '2026-12-20', endDate: '2026-12-20' })
    ).toBeNull();
  });

  it('validates closure announceDaysBefore bounds (0..10 integer)', () => {
    expect(validateAnnouncementInput({ ...baseClosure, announceDaysBefore: -1 })).toMatch(/préavis/i);
    expect(validateAnnouncementInput({ ...baseClosure, announceDaysBefore: 11 })).toMatch(/préavis/i);
    expect(validateAnnouncementInput({ ...baseClosure, announceDaysBefore: 1.5 })).toMatch(/préavis/i);
    expect(validateAnnouncementInput({ ...baseClosure, announceDaysBefore: 0 })).toBeNull();
    expect(validateAnnouncementInput({ ...baseClosure, announceDaysBefore: 10 })).toBeNull();
  });

  it('validates distributor_state options', () => {
    const baseDist: AnnouncementInput = {
      ...baseClosure,
      kind: 'distributor_state',
      distributorState: 'maintenance',
    };
    expect(validateAnnouncementInput(baseDist)).toBeNull();
    expect(
      // @ts-expect-error Ancien état reçu depuis un client obsolète.
      validateAnnouncementInput({ ...baseDist, distributorState: 'available_notice' })
    ).toMatch(/état valide/i);
    expect(validateAnnouncementInput({ ...baseDist, distributorState: '' })).toMatch(
      /état valide/i
    );
  });

  it('validates custom_info title and message lengths', () => {
    const baseCustom: AnnouncementInput = {
      ...baseClosure,
      kind: 'custom_info',
      title: 'Info',
      message: 'Message valide',
    };
    expect(validateAnnouncementInput(baseCustom)).toBeNull();
    expect(validateAnnouncementInput({ ...baseCustom, title: '   ' })).toMatch(/titre/i);
    expect(
      validateAnnouncementInput({
        ...baseCustom,
        title: 'x'.repeat(CUSTOM_INFO_TITLE_MAX_LEN + 1),
      })
    ).toMatch(/titre/i);
    expect(validateAnnouncementInput({ ...baseCustom, message: '' })).toMatch(/texte/i);
    expect(
      validateAnnouncementInput({
        ...baseCustom,
        message: 'y'.repeat(CUSTOM_INFO_MESSAGE_MAX_LEN + 1),
      })
    ).toMatch(/texte/i);
  });

  it('rejects unknown announcement kind', () => {
    expect(
      validateAnnouncementInput({ ...baseClosure, kind: 'unknown' as AnnouncementInput['kind'] })
    ).toMatch(/inconnu/i);
  });
});

describe('textFormat', () => {
  it('formats ingredient names cleanly', () => {
    expect(formatIngredientName('  vIANDE   HACHÉE ')).toBe('Viande hachée');
    expect(formatIngredientName('   ')).toBe('');
  });

  it('formats pizza names with French title casing, elisions, hyphens, and special "A"', () => {
    expect(formatPizzaName('la reine des neiges')).toBe('La Reine des Neiges');
    expect(formatPizzaName("l'italienne d'été")).toBe('L’Italienne d’Été');
    expect(formatPizzaName('saint-laurent')).toBe('Saint-Laurent');
    expect(formatPizzaName('pizz a jo')).toBe('Pizz A Jo');
    expect(formatPizzaName('   ')).toBe('');
  });

  it('formats category names with French title casing', () => {
    expect(formatCategoryName('les fondus de fromage')).toBe('Les Fondus de Fromage');
    expect(formatCategoryName('   ')).toBe('');
  });
});

describe('scheduleUtils', () => {
  it('parses and formats euro prices including edge cases', () => {
    expect(parseEurosToCents('12,50')).toBe(1250);
    expect(parseEurosToCents(' 12.5 € ')).toBe(1250);
    expect(parseEurosToCents('0')).toBe(0);
    expect(parseEurosToCents('-5')).toBeNull();
    expect(parseEurosToCents('12.34.56')).toBeNull();
    expect(parseEurosToCents('abc')).toBeNull();
    expect(parseEurosToCents('')).toBeNull();
    expect(formatPriceCents(1250)).toBe('12,50 €');
  });

  it('computes extra ingredient price by family', () => {
    expect(getIngredientExtraPriceCents('viande', DEFAULT_CATALOG.generalInfo)).toBe(
      DEFAULT_CATALOG.generalInfo.meatCheeseExtraCents
    );
    expect(getIngredientExtraPriceCents('fromage', DEFAULT_CATALOG.generalInfo)).toBe(
      DEFAULT_CATALOG.generalInfo.meatCheeseExtraCents
    );
    expect(getIngredientExtraPriceCents('poisson', DEFAULT_CATALOG.generalInfo)).toBe(
      DEFAULT_CATALOG.generalInfo.meatCheeseExtraCents
    );
    expect(getIngredientExtraPriceCents('legume', DEFAULT_CATALOG.generalInfo)).toBe(
      DEFAULT_CATALOG.generalInfo.otherExtraCents
    );
  });

  it('resolves pizza ingredients and ignores missing IDs', () => {
    const ingMap = new Map(DEFAULT_CATALOG.ingredients.map((i) => [i.id, i]));
    const pizza = {
      ...DEFAULT_CATALOG.pizzas[0],
      ingredientIds: ['tomate', 'non-existent-id', 'fromage'],
    };
    const res = resolvePizzaIngredients(pizza, ingMap);
    expect(res.items).toHaveLength(2);
    expect(res.items.map((i) => i.name)).toContain('Tomate');
  });

  it('sorts ingredients by family priority then French alphabetical order', () => {
    const sorted = sortIngredientsByFamilyAndName(DEFAULT_CATALOG.ingredients);
    expect(sorted[0].category).toBe('base');
    const lastIdx = sorted.length - 1;
    expect(['legume', 'sauce_autre']).toContain(sorted[lastIdx].category);
  });

  it('computes open/closed status across lunch, dinner, between slots, and closed days', () => {
    const schedule = DEFAULT_CATALOG.generalInfo.schedule;
    // Jeudi 17 déc 2026 : ouvert midi (11h-13h) et soir (18h-21h)
    const thursday = schedule.find((d) => d.dayIndex === 4)!;
    expect(thursday.closed).toBe(false);

    // 18h30 Europe/Paris (17:30 UTC in winter) -> pendant le service du soir
    const thursdayDinner = new Date('2026-12-17T17:30:00Z');
    expect(computeOpenStatus(schedule, {}, thursdayDinner).isOpen).toBe(true);

    // 15h00 Europe/Paris (14:00 UTC) -> fermé entre midi et soir
    const thursdayAfternoon = new Date('2026-12-17T14:00:00Z');
    const afternoonStatus = computeOpenStatus(schedule, {}, thursdayAfternoon);
    expect(afternoonStatus.isOpen).toBe(false);

    // 23h30 Europe/Paris (22:30 UTC) -> fermé après le service
    const thursdayLate = new Date('2026-12-17T22:30:00Z');
    expect(computeOpenStatus(schedule, {}, thursdayLate).isOpen).toBe(false);
  });
});
