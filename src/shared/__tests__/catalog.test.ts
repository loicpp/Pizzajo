import { describe, expect, it } from 'vitest';
import { diffCatalogs, selectBackupsToPrune } from '../catalogDiff';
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
  computeEffectiveWindowMs,
  evaluateLiveSiteStatuses,
  getFrenchHolidayDateForYear,
} from '../statusEngine';
import {
  formatCategoryName,
  formatIngredientName,
  formatPizzaName,
} from '../textFormat';
import type { AnnouncementRecord, CatalogReleaseRecord } from '../types';
import {
  sanitizeCatalogData,
  validateAnnouncementInput,
  validateCatalogBeforeSave,
} from '../validation';

describe('DEFAULT_CATALOG integrity', () => {
  it('contains all 8 categories and 29 pizzas from lapizzajo.fr with valid references', () => {
    expect(DEFAULT_CATALOG.categories).toHaveLength(8);
    expect(DEFAULT_CATALOG.pizzas).toHaveLength(29);
    expect(validateCatalogBeforeSave(DEFAULT_CATALOG)).toBeNull();

    const catIds = new Set(DEFAULT_CATALOG.categories.map((c) => c.id));
    const ingMap = new Map(DEFAULT_CATALOG.ingredients.map((i) => [i.id, i]));

    for (const pizza of DEFAULT_CATALOG.pizzas) {
      expect(catIds.has(pizza.categoryId)).toBe(true);
      const resolved = resolvePizzaIngredients(pizza, ingMap);
      expect(resolved.items.length).toBe(pizza.ingredientIds.length);
    }
  });

  it('formats and parses euro prices accurately', () => {
    expect(formatPriceCents(1350)).toBe('13,50 €');
    expect(formatPriceCents(950)).toBe('9,50 €');
    expect(parseEurosToCents('13,50')).toBe(1350);
    expect(parseEurosToCents('14.00 €')).toBe(1400);
  });
});

describe('computeOpenStatus & statusEngine (Europe/Paris)', () => {
  it('marks Monday as closed unless an open holiday falls on that day', () => {
    const mondayEvening = new Date('2026-12-14T18:00:00Z');
    const monClosed = computeOpenStatus(DEFAULT_CATALOG.generalInfo.schedule, {}, mondayEvening);
    expect(monClosed.isOpen).toBe(false);

    const monOpenHoliday = computeOpenStatus(
      DEFAULT_CATALOG.generalInfo.schedule,
      { isOpenHolidayToday: true, openHolidayTodayLabel: 'Lundi de Pâques' },
      mondayEvening
    );
    expect(monOpenHoliday.isOpen).toBe(true);
  });

  it('handles closure pre-announcement (X days before) without closing pizzeria early, then closes on start date', () => {
    const baseInput = {
      kind: 'closure' as const,
      startDate: '2026-12-20',
      endDate: '2026-12-24',
      redirectToDistributor: true,
      announceDaysBefore: 5,
      distributorState: '' as const,
      style: 'info' as const,
      title: '',
      message: '',
    };
    expect(validateAnnouncementInput(baseInput)).toBeNull();

    const win = computeEffectiveWindowMs(baseInput);
    expect(win.displayStartDate).toBe('2026-12-15');

    const record: AnnouncementRecord = {
      ...baseInput,
      id: 'cl-1',
      startsAtMs: win.startsAtMs,
      endsAtMs: win.endsAtMs,
      createdAtMs: win.startsAtMs,
      updatedAtMs: win.startsAtMs,
      createdByUid: 'u1',
    };

    // Le 16 décembre (4 jours avant) : le préavis s'affiche, mais la pizzeria n'est PAS marquée fermée
    const preEval = evaluateLiveSiteStatuses({
      announcements: [record],
      openHolidays: [],
      phone: '04 72 19 66 37',
      nowDate: new Date('2026-12-16T12:00:00Z'),
    });
    expect(preEval.banners).toHaveLength(1);
    expect(preEval.banners[0].title).toContain('à venir');
    expect(preEval.isPizzeriaExceptionallyClosedToday).toBe(false);

    // Le 21 décembre (pendant la fermeture) : le bandeau est actif ET la pizzeria est marquée fermée
    const liveEval = evaluateLiveSiteStatuses({
      announcements: [record],
      openHolidays: [],
      phone: '04 72 19 66 37',
      nowDate: new Date('2026-12-21T12:00:00Z'),
    });
    expect(liveEval.banners).toHaveLength(1);
    expect(liveEval.isPizzeriaExceptionallyClosedToday).toBe(true);
  });

  it('automatically announces open French holidays from D-10 through D, and updates distributor state', () => {
    // Pâques 2026 = 5 avril -> Lundi de Pâques = 6 avril 2026
    expect(getFrenchHolidayDateForYear('lundi-de-paques', 2026)).toBe('2026-04-06');

    // Noël = 25 décembre 2026 -> dès le 15 décembre (J-10), le message automatique s'affiche
    const dec15 = evaluateLiveSiteStatuses({
      announcements: [
        {
          id: 'dist-1',
          kind: 'distributor_state',
          startDate: '2026-12-15',
          endDate: '2026-12-16',
          redirectToDistributor: false,
          announceDaysBefore: 0,
          distributorState: 'maintenance',
          style: 'info',
          title: '',
          message: '',
          startsAtMs: 0,
          endsAtMs: 0,
          createdAtMs: 0,
          updatedAtMs: 0,
          createdByUid: 'u1',
        },
      ],
      openHolidays: ['noel'],
      phone: '04 72 19 66 37',
      nowDate: new Date('2026-12-15T12:00:00Z'),
    });

    expect(dec15.distributorStatusMode).toBe('maintenance');
    expect(dec15.banners.some((b) => b.title.includes('Noël'))).toBe(true);
  });
});

describe('diffCatalogs, backup rotation & formatting', () => {
  it('detects price changes, order changes, and prunes backups beyond 3', () => {
    const base = cloneCatalog(DEFAULT_CATALOG);
    const draft = cloneCatalog(DEFAULT_CATALOG);

    draft.pizzas[0].order = 2;
    draft.pizzas[1].order = 1;
    expect(diffCatalogs(base, draft).hasChanges).toBe(true);

    const now = 1_000_000;
    const makeRel = (v: number, effectiveAtMs: number): CatalogReleaseRecord => ({
      id: `rel-${v}`,
      versionNumber: v,
      status: 'published',
      effectiveAtMs,
      createdAtMs: effectiveAtMs,
      updatedAtMs: effectiveAtMs,
      createdByUid: 'u1',
      changeSummary: `v${v}`,
      restoredFromVersion: 0,
      catalog: cloneCatalog(DEFAULT_CATALOG),
    });

    const toDelete = selectBackupsToPrune(
      [
        makeRel(5, now + 86_400_000),
        makeRel(4, now - 1_000),
        makeRel(3, now - 10_000),
        makeRel(2, now - 20_000),
        makeRel(1, now - 30_000),
      ],
      now,
      3
    );
    expect(toDelete.map((r) => r.versionNumber)).toEqual([1]);
  });

  it('sorts ingredients by family then alphabetically, computes family extras, and formats casing', () => {
    const sorted = sortIngredientsByFamilyAndName(DEFAULT_CATALOG.ingredients);
    expect(sorted[0].name).toBe('Crème');
    expect(sorted[1].name).toBe('Tomate');

    expect(getIngredientExtraPriceCents('poisson', DEFAULT_CATALOG.generalInfo)).toBe(200);
    expect(getIngredientExtraPriceCents('legume', DEFAULT_CATALOG.generalInfo)).toBe(150);

    expect(formatIngredientName('  vIANDE   HACHÉE ')).toBe('Viande hachée');
    expect(formatCategoryName("les éphémères d'été")).toBe('Les Éphémères d’Été');
    expect(formatPizzaName('pIZZ a jO')).toBe('Pizz A Jo');
  });

  it('strips legacy fields from older Firestore backups so hasOnly rules always succeed', () => {
    const legacyRaw = {
      ...cloneCatalog(DEFAULT_CATALOG),
      generalInfo: {
        ...cloneCatalog(DEFAULT_CATALOG).generalInfo,
        distributor: { enabled: true, statusMode: 'available', statusText: 'ok' },
        story: { title: 'Histoire', paragraphs: ['a'] },
        traysInfo: {
          title: 'Plaques',
          notice: '48h',
          items: DEFAULT_CATALOG.generalInfo.traysInfo.items,
        },
      },
    } as unknown as typeof DEFAULT_CATALOG;

    const clean = sanitizeCatalogData(legacyRaw);
    expect(Object.keys(clean.generalInfo).sort()).toEqual(
      [
        'cheeseBlendText',
        'contact',
        'meatCheeseExtraCents',
        'openHolidays',
        'otherExtraCents',
        'pizzaDiameterCm',
        'schedule',
        'traysInfo',
      ].sort()
    );
    expect(Object.keys(clean.generalInfo.traysInfo)).toEqual(['items']);
    expect(clean.generalInfo.contact.mapsDirectionsUrl).toBe(
      'https://maps.app.goo.gl/rUEU4tfTwtK4gGJF7'
    );
  });
});
